import { mock, test } from "node:test";
import assert from "node:assert/strict";

let activeRole = "owner";
let revokeAfterPreflight = false;
const queryLog = [];

async function sql(strings, ...values) {
  const statement = strings.join("?");
  queryLog.push({ statement, values });
  if (statement.includes("FROM restaurant_members")) {
    if (revokeAfterPreflight && queryLog.filter(q => q.statement.includes("FROM restaurant_members")).length > 1) {
      return activeRole ? [{ role: activeRole }] : [];
    }
    return activeRole ? [{ role: activeRole }] : [];
  }
  if (statement.includes("WITH authorized AS MATERIALIZED")) {
    if (revokeAfterPreflight) {
      activeRole = "staff";
      return [];
    }
    return [{ id: "supplier-a", name: "Proveedor de prueba", contactName: "", phone: "", email: "", notes: "", isActive: true }];
  }
  throw new Error("UNEXPECTED_TEST_QUERY");
}

mock.module("../api/_lib/auth.js", {
  namedExports: { requireUser: async () => ({ userId: "owner-a" }) }
});
mock.module("../api/_lib/db.js", {
  namedExports: { db: () => sql }
});
const { default: suppliersHandler } = await import("../api/suppliers.js");

function response() {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    send(body) { this.body = JSON.parse(body); return this; }
  };
}

test("supplier creation locks and revalidates current manager membership in the write statement", async () => {
  activeRole = "owner";
  revokeAfterPreflight = false;
  queryLog.length = 0;
  const res = response();
  await suppliersHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    name: "Proveedor de prueba"
  } }, res);
  assert.equal(res.statusCode, 201);
  const write = queryLog.find(q => q.statement.includes("WITH authorized AS MATERIALIZED"));
  assert.ok(write);
  assert.ok(write.statement.includes("FOR UPDATE"));
  assert.ok(write.statement.includes("INSERT INTO suppliers"));
  assert.ok(write.statement.includes("FROM authorized"));
});

test("supplier creation is denied if manager role is revoked after preflight", async () => {
  activeRole = "owner";
  revokeAfterPreflight = true;
  queryLog.length = 0;
  const res = response();
  await suppliersHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    name: "Proveedor de prueba"
  } }, res);
  assert.equal(res.statusCode, 403);
  const write = queryLog.find(q => q.statement.includes("WITH authorized AS MATERIALIZED"));
  assert.ok(write);
  assert.ok(write.statement.includes("FOR UPDATE"));
  assert.ok(write.statement.includes("FROM authorized"));
});

test("supplier updates recheck current membership and deny a revoked manager", async () => {
  activeRole = "owner";
  revokeAfterPreflight = true;
  queryLog.length = 0;
  const res = response();
  await suppliersHandler({ method: "PATCH", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    supplierId: "22222222-2222-4222-8222-222222222222",
    name: "Nombre actualizado"
  } }, res);
  assert.equal(res.statusCode, 403);
  const write = queryLog.find(q => q.statement.includes("WITH authorized AS MATERIALIZED"));
  assert.ok(write);
  assert.ok(write.statement.includes("FOR UPDATE"));
  assert.ok(write.statement.includes("UPDATE suppliers"));
  assert.ok(write.statement.includes("EXISTS (SELECT 1 FROM authorized)"));
});
