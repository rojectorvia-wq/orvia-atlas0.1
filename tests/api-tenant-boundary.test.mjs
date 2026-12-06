import { mock, test } from "node:test";
import assert from "node:assert/strict";

let activeUserId = "user-a";
const memberships = new Map([
  ["11111111-1111-4111-8111-111111111111:user-a", "owner"],
  ["22222222-2222-4222-8222-222222222222:user-b", "owner"],
  ["11111111-1111-4111-8111-111111111111:staff-a", "staff"]
]);
const queryLog = [];

async function sql(strings, ...values) {
  const statement = strings.join("?");
  queryLog.push({ statement, values });
  if (statement.includes("FROM restaurant_members")) {
    const role = memberships.get(`${values[0]}:${values[1]}`);
    return role ? [{ role }] : [];
  }
  if (statement.includes("FROM orders")) {
    return [{ id: "order-a", restaurant_id: values[0] }];
  }
  if (statement.includes("FROM financial_transactions")) return [];
  throw new Error("UNEXPECTED_TEST_QUERY");
}
sql.transaction = async statements => Promise.all(statements.map(statement => statement));

mock.module("../api/_lib/auth.js", {
  namedExports: {
    requireUser: async () => ({ userId: activeUserId })
  }
});
mock.module("../api/_lib/db.js", {
  namedExports: { db: () => sql }
});

const { default: ordersHandler } = await import("../api/orders.js");
const { default: financeHandler } = await import("../api/finance.js");

function response() {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    send(body) { this.body = JSON.parse(body); return this; }
  };
}

test("a user cannot read another restaurant's orders", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await ordersHandler({ method: "GET", query: { restaurantId: "22222222-2222-4222-8222-222222222222" }, headers: {} }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("FROM orders")), false);
});

test("an authorized order read is scoped to the requested restaurant", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await ordersHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 200);
  const orderQuery = queryLog.find(query => query.statement.includes("FROM orders"));
  assert.ok(orderQuery, "orders query should execute after membership is confirmed");
  assert.ok(orderQuery.statement.includes("restaurant_id = ?"));
  assert.ok(orderQuery.values.includes("11111111-1111-4111-8111-111111111111"));
});

test("staff cannot read finance and the financial query is never executed", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await financeHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("FROM financial_transactions")), false);
});
