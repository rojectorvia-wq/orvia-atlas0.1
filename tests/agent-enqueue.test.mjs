import { mock, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

let activeUserId = "owner-a";
let memberRole = "owner";
let currentRole = "owner";
let roleChecks = 0;
let recentCount = 0;
let insertRows = [{ id: "queued-task-1", status: "queued" }];
let existingRows = [];
const queries = [];

async function sql(strings, ...values) {
  const statement = strings.join("?");
  queries.push({ statement, values });
  if (statement.includes("INSERT INTO agent_tasks")) {
    if (statement.includes("FROM restaurant_members AS current_member") && ["luz", "jote"].includes(values[1]) && !["owner", "manager"].includes(currentRole)) return [];
    return insertRows;
  }
  if (statement.includes("FROM restaurant_members")) {
    const role = roleChecks++ === 0 ? memberRole : currentRole;
    return role ? [{ role }] : [];
  }
  if (statement.includes("SELECT count(*)::int AS total FROM agent_tasks")) return [{ total: recentCount }];
  if (statement.includes("agent_id AS") && statement.includes("requestFingerprint")) return existingRows;
  throw new Error("UNEXPECTED_TEST_QUERY");
}

mock.module("../api/_lib/auth.js", { namedExports: { requireUser: async () => ({ userId: activeUserId }) } });
mock.module("../api/_lib/db.js", { namedExports: { db: () => sql } });
const { default: handler } = await import("../api/agent-enqueue.js");

function response() {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    send(body) { this.body = JSON.parse(body); return this; }
  };
}
const baseBody = {
  restaurantId: "11111111-1111-4111-8111-111111111111",
  agentId: "jote",
  message: "Analiza el inventario de hoy",
  idempotencyKey: "request-key-000001"
};

test("enqueue creates only a queued analysis task and does not execute actions", async () => {
  activeUserId = "owner-a"; memberRole = "owner"; currentRole = "owner"; roleChecks = 0; recentCount = 0;
  insertRows = [{ id: "queued-task-1", status: "queued" }]; queries.length = 0;
  const res = response();
  await handler({ method: "POST", headers: {}, body: baseBody }, res);
  assert.equal(res.statusCode, 202);
  assert.equal(res.body.status, "queued");
  assert.equal(res.body.actionsExecuted, false);
  const insert = queries.find(q => q.statement.includes("INSERT INTO agent_tasks"));
  assert.ok(insert);
  assert.ok(insert.statement.includes("'analysis'"));
  assert.ok(insert.statement.includes("'queued'"));
  assert.ok(insert.statement.includes("FROM restaurant_members AS current_member"));
  assert.ok(insert.statement.includes("current_member.role IN ('owner', 'manager')"));
  assert.ok(insert.values.includes("11111111-1111-4111-8111-111111111111"));
});

test("staff is rejected from privileged LUZ and JOTE agents before rate-limit or task insertion", async () => {
  activeUserId = "staff-a"; memberRole = "staff"; currentRole = "staff"; roleChecks = 0;
  for (const [agentId, idempotencyKey] of [["luz", "request-key-000002"], ["jote", "request-key-000003"]]) {
    queries.length = 0;
    const res = response();
    await handler({ method: "POST", headers: {}, body: { ...baseBody, agentId, idempotencyKey } }, res);
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.code, "AGENT_ROLE_FORBIDDEN");
    assert.equal(queries.some(q => q.statement.includes("SELECT count(*)::int AS total")), false);
    assert.equal(queries.some(q => q.statement.includes("INSERT INTO agent_tasks")), false);
  }
});

test("a user without membership cannot enqueue for another restaurant", async () => {
  activeUserId = "outsider"; memberRole = null; currentRole = null; roleChecks = 0; queries.length = 0;
  const res = response();
  await handler({ method: "POST", headers: {}, body: baseBody }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queries.some(q => q.statement.includes("INSERT INTO agent_tasks")), false);
});

test("reusing an idempotency key with different request content is rejected", async () => {
  activeUserId = "owner-a"; memberRole = "owner"; currentRole = "owner"; roleChecks = 0; recentCount = 0;
  insertRows = []; existingRows = [{ id: "prior-task", status: "queued", agentId: "jote", requestFingerprint: "different-request" }];
  queries.length = 0;
  const res = response();
  await handler({ method: "POST", headers: {}, body: baseBody }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.error, "La clave de solicitud ya fue utilizada con otra consulta.");
});

test("invalid idempotency keys are rejected before database access", async () => {
  queries.length = 0;
  const res = response();
  await handler({ method: "POST", headers: {}, body: { ...baseBody, idempotencyKey: "short" } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(queries.length, 0);
});


test("privileged enqueue is blocked if the role is downgraded before the insert", async () => {
  activeUserId = "owner-a"; memberRole = "owner"; currentRole = "staff"; roleChecks = 0;
  recentCount = 0; insertRows = []; existingRows = []; queries.length = 0;
  const res = response();
  await handler({ method: "POST", headers: {}, body: { ...baseBody, agentId: "luz", idempotencyKey: "request-key-000099" } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.code, "AGENT_ROLE_FORBIDDEN");
  const insert = queries.find(q => q.statement.includes("INSERT INTO agent_tasks"));
  assert.ok(insert.statement.includes("FROM restaurant_members AS current_member"));
  assert.equal(queries.some(q => q.statement.includes("agent_id AS") && q.statement.includes("JOIN restaurant_members AS current_member")), true);
});


test("an identical retry is returned even when the rate limit is already reached", async () => {
  activeUserId = "owner-a"; memberRole = "owner"; currentRole = "owner"; roleChecks = 0;
  recentCount = 5; insertRows = [];
  const fingerprint = createHash("sha256").update("jote\\nAnaliza el inventario de hoy").digest("hex");
  existingRows = [{ id: "prior-task", status: "queued", agentId: "jote", requestFingerprint: fingerprint }];
  queries.length = 0;
  const res = response();
  await handler({ method: "POST", headers: {}, body: baseBody }, res);
  assert.equal(res.statusCode, 202);
  assert.equal(res.body.taskId, "prior-task");
  assert.equal(res.body.deduplicated, true);
  assert.equal(queries.some(q => q.statement.includes("SELECT count(*)::int AS total")), false);
  assert.equal(queries.some(q => q.statement.includes("INSERT INTO agent_tasks")), false);
});

test("reusing a key with different content is rejected even when the rate limit is reached", async () => {
  activeUserId = "owner-a"; memberRole = "owner"; currentRole = "owner"; roleChecks = 0;
  recentCount = 5; insertRows = [];
  existingRows = [{ id: "prior-task", status: "queued", agentId: "jote", requestFingerprint: "not-the-same-request" }];
  queries.length = 0;
  const res = response();
  await handler({ method: "POST", headers: {}, body: baseBody }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(queries.some(q => q.statement.includes("SELECT count(*)::int AS total")), false);
  assert.equal(queries.some(q => q.statement.includes("INSERT INTO agent_tasks")), false);
});

test("a new request is rate limited and not inserted when the temporal limit is reached", async () => {
  activeUserId = "owner-a"; memberRole = "owner"; currentRole = "owner"; roleChecks = 0;
  recentCount = 5; insertRows = [];
  existingRows = [];
  queries.length = 0;
  const res = response();
  await handler({ method: "POST", headers: {}, body: { ...baseBody, idempotencyKey: "request-key-new-0001" } }, res);
  assert.equal(res.statusCode, 429);
  assert.equal(queries.some(q => q.statement.includes("SELECT count(*)::int AS total")), true);
  assert.equal(queries.some(q => q.statement.includes("INSERT INTO agent_tasks")), false);
});
