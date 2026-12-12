import { mock, test } from "node:test";
import assert from "node:assert/strict";

let role = "owner";
let revokeDuringUpdate = false;
const queryLog = [];
async function sql(strings, ...values) {
  const statement = strings.join("?");
  queryLog.push({ statement, values });
  if (statement.includes("WITH authorized AS MATERIALIZED") && statement.includes("UPDATE operational_alerts")) {
    if (revokeDuringUpdate) {
      role = "staff";
      return [];
    }
    return [{
      id: "alert-a", status: "resolved", acknowledgedAt: null,
      resolvedAt: "2026-12-07T12:00:00Z"
    }];
  }
  if (statement.includes("FROM restaurant_members")) return role ? [{ role }] : [];
  if (statement.includes("WITH current_access AS MATERIALIZED")) {
    return role === "owner" ? [{
      id: "alert-a", ruleKey: "CASH_VARIANCE", entityType: "cash_closing",
      entityId: "closing-a", severity: "warning", status: "open",
      title: "Diferencia", message: "Revisar", detectedAt: "2026-12-07T12:00:00Z"
    }] : [];
  }
  if (statement.includes("WITH authorized AS MATERIALIZED") && statement.includes("UPDATE operational_alerts")) {
    return revokeDuringUpdate ? [] : [{
      id: "alert-a", status: "resolved", acknowledgedAt: null,
      resolvedAt: "2026-12-07T12:00:00Z"
    }];
  }
  throw new Error("UNEXPECTED_TEST_QUERY");
}
mock.module("../api/_lib/auth.js", {
  namedExports: { requireUser: async () => ({ userId: "owner-a" }) }
});
mock.module("../api/_lib/db.js", { namedExports: { db: () => sql } });
const { default: alertsHandler } = await import("../api/alerts.js");

function response() {
  return {
    statusCode: 200, headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    send(body) { this.body = JSON.parse(body); return this; }
  };
}

test("alert update revalidates owner role in the same SQL statement as update and audit", async () => {
  role = "owner";
  revokeDuringUpdate = false;
  queryLog.length = 0;
  const res = response();
  await alertsHandler({ method: "PATCH", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    alertId: "22222222-2222-4222-8222-222222222222",
    action: "resolve"
  } }, res);
  assert.equal(res.statusCode, 200);
  const update = queryLog.find(q => q.statement.includes("UPDATE operational_alerts"));
  assert.ok(update);
  assert.ok(update.statement.includes("WITH authorized AS MATERIALIZED"));
  assert.ok(update.statement.includes("FOR UPDATE"));
  assert.ok(update.statement.includes("INSERT INTO activity_log"));
});

test("alert update is denied if manager role is revoked after preflight", async () => {
  role = "owner";
  revokeDuringUpdate = true;
  queryLog.length = 0;
  const res = response();
  await alertsHandler({ method: "PATCH", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    alertId: "22222222-2222-4222-8222-222222222222",
    action: "resolve"
  } }, res);
  assert.equal(res.statusCode, 403);
  const update = queryLog.find(q => q.statement.includes("UPDATE operational_alerts"));
  assert.ok(update);
  assert.ok(update.statement.includes("EXISTS (SELECT 1 FROM authorized)"));
  assert.ok(update.statement.includes("SELECT ? , ? , 'alerts.resolved'") || update.statement.includes("'alerts.resolved'"));
});

test("alert reads determine sensitive visibility from current database role", async () => {
  role = "owner";
  revokeDuringUpdate = false;
  queryLog.length = 0;
  const res = response();
  await alertsHandler({ method: "GET", query: {
    restaurantId: "11111111-1111-4111-8111-111111111111"
  }, headers: {} }, res);
  assert.equal(res.statusCode, 200);
  const read = queryLog.find(q => q.statement.includes("WITH current_access AS MATERIALIZED"));
  assert.ok(read);
  assert.ok(read.statement.includes("current_access.role IN ('owner','manager')"));
  assert.ok(read.statement.includes("FOR UPDATE"));
});
