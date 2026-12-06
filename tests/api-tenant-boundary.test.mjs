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
  if (statement.includes("FROM inventory_items")) {
    return [{ id: "item-a", name: "Pan", quantity: 10, unitCostCop: null }];
  }
  if (statement.includes("FROM operational_alerts")) return [];
  if (statement.includes("FROM cash_closings")) return [];
  if (statement.includes("UPDATE operational_alerts")) return [];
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
const { default: inventoryHandler } = await import("../api/inventory.js");
const { default: movementHandler } = await import("../api/inventory-movements.js");
const { default: alertsHandler } = await import("../api/alerts.js");
const { default: cashCloseHandler } = await import("../api/cash-close.js");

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

test("staff inventory read does not expose unit costs", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await inventoryHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 200);
  const inventoryQuery = queryLog.find(query => query.statement.includes("FROM inventory_items"));
  assert.ok(inventoryQuery);
  assert.ok(inventoryQuery.statement.includes("CASE WHEN ? THEN unit_cost_cop ELSE NULL END"));
  assert.equal(inventoryQuery.values.includes(false), true);
});

test("staff cannot create inventory items", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await inventoryHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    name: "Pan", unit: "unidad", openingQuantity: 5
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("INSERT INTO inventory_items")), false);
});

test("staff cannot register inventory movements", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await movementHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    itemId: "33333333-3333-4333-8333-333333333333",
    movementType: "purchase", quantity: 2
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("UPDATE inventory_items")), false);
});

test("staff alert reads are tenant-scoped and exclude cash-closing alerts", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await alertsHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 200);
  const alertQuery = queryLog.find(query => query.statement.includes("FROM operational_alerts"));
  assert.ok(alertQuery);
  assert.ok(alertQuery.statement.includes("restaurant_id = ?"));
  assert.ok(alertQuery.statement.includes("entity_type <> 'cash_closing'"));
  assert.ok(alertQuery.values.includes("11111111-1111-4111-8111-111111111111"));
});

test("staff cannot change operational alerts", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await alertsHandler({ method: "PATCH", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    alertId: "33333333-3333-4333-8333-333333333333",
    action: "resolve"
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("UPDATE operational_alerts")), false);
});

test("staff cannot read cash closings", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await cashCloseHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("FROM cash_closings")), false);
});


test("a user from restaurant A cannot read restaurant B inventory", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await inventoryHandler({ method: "GET", query: { restaurantId: "22222222-2222-4222-8222-222222222222" }, headers: {} }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("FROM inventory_items")), false);
});

test("a user from restaurant A cannot register a movement in restaurant B", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await movementHandler({ method: "POST", headers: {}, body: {
    restaurantId: "22222222-2222-4222-8222-222222222222",
    itemId: "33333333-3333-4333-8333-333333333333",
    movementType: "purchase", quantity: 2
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("UPDATE inventory_items")), false);
});

test("staff cannot create financial transactions", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await financeHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    transactionType: "income", category: "Venta", amountCop: 10000
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("INSERT INTO financial_transactions")), false);
});


test("an owner cannot update an alert outside the selected restaurant", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await alertsHandler({ method: "PATCH", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    alertId: "44444444-4444-4444-8444-444444444444",
    action: "resolve"
  } }, res);
  assert.equal(res.statusCode, 409);
  const updateQuery = queryLog.find(query => query.statement.includes("UPDATE operational_alerts"));
  assert.ok(updateQuery, "alert update should be attempted only after membership is confirmed");
  assert.ok(updateQuery.statement.includes("restaurant_id = ?"));
  assert.ok(updateQuery.values.includes("11111111-1111-4111-8111-111111111111"));
  assert.equal(queryLog.some(query => query.statement.includes("INSERT INTO activity_log")), false);
});

test("staff cannot create cash closings", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await cashCloseHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    countedCashCop: 10000
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("INSERT INTO cash_closings")), false);
});
