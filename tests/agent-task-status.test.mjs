import { mock, test } from "node:test";
import assert from "node:assert/strict";

let activeUserId = "owner-a";
let memberRole = "owner";
let queryRole = "owner";
let taskRows = [];
const queries = [];

async function sql(strings, ...values) {
  const statement = strings.join("?");
  queries.push({ statement, values });
  if (statement.includes("FROM restaurant_members")) return memberRole ? [{ role: memberRole }] : [];
  if (statement.includes("FROM agent_tasks")) return taskRows.map(row => ({ ...row, currentRole: queryRole }));
  throw new Error("UNEXPECTED_TEST_QUERY");
}

mock.module("../api/_lib/auth.js", { namedExports: { requireUser: async () => ({ userId: activeUserId }) } });
mock.module("../api/_lib/db.js", { namedExports: { db: () => sql } });
const { default: handler } = await import("../api/agent-task-status.js");

function response() {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    send(body) { this.body = JSON.parse(body); return this; }
  };
}

const query = {
  restaurantId: "11111111-1111-4111-8111-111111111111",
  taskId: "22222222-2222-4222-8222-222222222222"
};

test("restaurant member can read status and completed answer of own task", async () => {
  activeUserId = "staff-a"; memberRole = "staff"; queryRole = "staff"; queries.length = 0;
  taskRows = [{ id: query.taskId, agentId: "nani", taskType: "analysis", status: "completed",
    result: { answer: "Informe disponible" }, errorCode: null, createdAt: "now", updatedAt: "now", currentRole: "staff" }];
  const res = response();
  await handler({ method: "GET", query }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.task.answer, "Informe disponible");
  assert.equal(res.body.actionsExecuted, false);
  const select = queries.find(q => q.statement.includes("FROM agent_tasks"));
  assert.ok(select.statement.includes("requested_by"));
  assert.ok(select.statement.includes("JOIN restaurant_members AS current_member"));
  assert.ok(select.statement.includes('current_member.role AS "currentRole"'));
});

test("staff cannot retrieve financial or inventory results after role downgrade", async () => {
  activeUserId = "staff-a"; memberRole = "staff"; queryRole = "staff";
  for (const agentId of ["luz", "jote"]) {
    taskRows = [{ id: query.taskId, agentId, taskType: "analysis", status: "completed",
      result: { answer: "Contenido restringido" }, errorCode: null, currentRole: "staff" }];
    const res = response();
    await handler({ method: "GET", query }, res);
    assert.equal(res.statusCode, 403);
    assert.equal(res.body.task, undefined);
  }
});

test("user cannot retrieve another member's task", async () => {
  activeUserId = "staff-b"; memberRole = "staff"; queryRole = "staff"; taskRows = [];
  const res = response();
  await handler({ method: "GET", query }, res);
  assert.equal(res.statusCode, 404);
});

test("non-member cannot read task status", async () => {
  activeUserId = "outsider"; memberRole = null; queryRole = "staff"; taskRows = []; queries.length = 0;
  const res = response();
  await handler({ method: "GET", query }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queries.some(q => q.statement.includes("FROM agent_tasks")), false);
});

test("invalid identifiers are rejected before database access", async () => {
  queries.length = 0;
  const res = response();
  await handler({ method: "GET", query: { restaurantId: "bad", taskId: query.taskId } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(queries.length, 0);
});


test("task result query rechecks the current membership role in the same SQL statement", async () => {
  activeUserId = "staff-a"; memberRole = "owner"; queryRole = "staff"; queries.length = 0;
  taskRows = [{ id: query.taskId, agentId: "luz", taskType: "analysis", status: "completed",
    result: { answer: "Finanzas" }, errorCode: null, currentRole: "staff" }];
  const res = response();
  await handler({ method: "GET", query }, res);
  assert.equal(res.statusCode, 403);
  const taskQuery = queries.find(q => q.statement.includes("FROM agent_tasks"));
  assert.ok(taskQuery.statement.includes("JOIN restaurant_members AS current_member"));
  assert.ok(taskQuery.statement.includes("current_member.clerk_user_id"));
});
