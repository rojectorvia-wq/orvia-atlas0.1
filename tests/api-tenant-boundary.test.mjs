import { mock, test } from "node:test";
import assert from "node:assert/strict";

let activeUserId = "user-a";
let recipeIngredientExists = true;
let cashDateClosed = false;
let alertEvaluationMode = false;
let alertPatchMode = false;
const memberships = new Map([
  ["11111111-1111-4111-8111-111111111111:user-a", "owner"],
  ["22222222-2222-4222-8222-222222222222:user-b", "owner"],
  ["11111111-1111-4111-8111-111111111111:staff-a", "staff"]
]);
const queryLog = [];

async function sql(strings, ...values) {
  const statement = strings.join("?");
  queryLog.push({ statement, values });
  if (statement.includes("WITH locked_restaurant") && statement.includes("INSERT INTO financial_transactions")) {
    return cashDateClosed ? [] : [{ id: "finance-a", transactionType: "expense", category: "Insumos", amountCop: 5000 }];
  }
  if (statement.includes("INSERT INTO cash_closings")) return [{ id: "closing-a", cashDifferenceCop: 0 }];
  if (statement.includes("FROM agent_tasks t")) return [{ id: "task-a", agentId: "jote", agentName: "ORVIA JOTE", taskType: "analysis", status: "completed", message: "Revisar inventario", answer: "Revisar existencias", createdAt: "2026-12-06T10:00:00Z", updatedAt: "2026-12-06T10:01:00Z" }];
  if (statement.includes("FROM agent_tasks") && statement.includes("GROUP BY status")) return [{ status: "completed", total: 1 }];
  if (statement.includes("FROM restaurant_members") && !statement.includes("UPDATE operational_alerts")) {
    const role = memberships.get(`${values[0]}:${values[1]}`);
    return role ? [{ role }] : [];
  }
  if (statement.includes("FROM orders") && statement.includes("idempotency_key")) return [];
  if (statement.includes("FROM orders")) {
    return [{ id: "order-a", restaurant_id: values[0] }];
  }
  if (statement.includes("FROM order_lines")) return [];
  if (statement.includes("FROM menu_items")) {
    return [{ id: "55555555-5555-4555-8555-555555555555", name: "Hamburguesa prueba", price_cop: 15000 }];
  }
  if (statement.includes("id = ANY")) return recipeIngredientExists ? [{ id: "33333333-3333-4333-8333-333333333333" }] : [];
  if (statement.includes("INSERT INTO orders")) {
    return [{ id: values[0], customer: values[2], items: values[3], amount: values[4], status: values[5], created_at: "2026-12-07T12:00:00Z" }];
  }
  if (statement.includes("INSERT INTO recipes")) return [{ id: "recipe-a", ingredientCount: 1 }];
  if (statement.includes("RETURNING id, event_type AS")) return [{ id: "history-entry-a", eventType: values[2], detail: JSON.parse(values[3]), createdAt: "2026-12-12T12:00:00Z" }];
  if (statement.includes("UPDATE operational_alerts")) {
    if (values.includes("44444444-4444-4444-8444-444444444444")) return [];
    if (alertPatchMode && statement.includes("RETURNING id, status")) {
      return [{
        id: "alert-a",
        status: statement.includes("status = 'acknowledged'") ? "acknowledged" : "resolved",
        acknowledgedAt: statement.includes("status = 'acknowledged'") ? "2026-12-06T12:00:00Z" : null,
        resolvedAt: statement.includes("status = 'resolved'") ? "2026-12-06T12:00:00Z" : null
      }];
    }
    return [];
  }
  if (statement.includes("INSERT INTO order_lines") || statement.includes("INSERT INTO activity_log")) return [];
  if (statement.includes("orvia_capture_order_payment")) {
    return [{ result: { paymentId: "payment-a", orderId: "order-a", paymentStatus: "paid", paidAmountCop: 15000, amountCop: 15000, replayed: false, stockConsumed: true } }];
  }
  if (statement.includes("FROM financial_transactions")) return [];
  if (statement.includes("FROM inventory_items")) {
    return alertEvaluationMode ? [] : [{ id: "item-a", name: "Pan", quantity: 10, unitCostCop: null }];
  }
  if (statement.includes("FROM purchases p")) return [];
  if (statement.includes("FROM operational_alerts")) return [];
  if (statement.includes("FROM cash_closings")) return [];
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
const { default: orderPaymentHandler } = await import("../api/order-payment.js");
const { default: recipesHandler } = await import("../api/recipes.js");
const { default: purchasesHandler } = await import("../api/purchases.js");
const { default: purchasePaymentsHandler } = await import("../api/purchase-payments.js");
const { default: decisionHistoryHandler } = await import("../api/decision-history.js");
const { default: agentTasksHandler } = await import("../api/agent-tasks.js");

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


test("owner alert evaluation includes supplier invoices nearing due date", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  alertEvaluationMode = true;
  await alertsHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111"
  } }, res);
  alertEvaluationMode = false;
  assert.equal(res.statusCode, 200);
  const purchaseQuery = queryLog.find(entry => entry.statement.includes("FROM purchases p"));
  assert.ok(purchaseQuery, "supplier due-date query should run for authorized owner");
  assert.ok(purchaseQuery.statement.includes("p.restaurant_id = ?"));
  assert.ok(purchaseQuery.statement.includes("p.due_date <= (now() AT TIME ZONE 'America/Bogota')::date + 7"));
  assert.ok(purchaseQuery.statement.includes("EXISTS (SELECT 1 FROM authorized)"),
    "supplier due-date query must enforce current owner/manager access in the same SQL statement");
  assert.ok(purchaseQuery.statement.includes("FOR UPDATE"),
    "supplier due-date query must lock the current membership row while checking access");
});

test("owner can acknowledge and resolve alerts without running supplier-due evaluation", async () => {
  activeUserId = "user-a";
  for (const action of ["acknowledge", "resolve"]) {
    queryLog.length = 0;
    const res = response();
    alertPatchMode = true;
    await alertsHandler({ method: "PATCH", headers: {}, body: {
      restaurantId: "11111111-1111-4111-8111-111111111111",
      alertId: "66666666-6666-4666-8666-666666666666",
      action
    } }, res);
    alertPatchMode = false;
    assert.equal(res.statusCode, 200, `owner should be able to ${action} an alert`);
    assert.ok(queryLog.some(entry => entry.statement.includes("INSERT INTO activity_log")),
      "the alert action should be recorded in the activity log");
    assert.equal(queryLog.some(entry => entry.statement.includes("FROM purchases p")), false,
      "PATCH must not run supplier due-date evaluation");
  }
});

test("staff cannot acknowledge or resolve operational alerts", async () => {
  activeUserId = "staff-a";
  for (const action of ["acknowledge", "resolve"]) {
    queryLog.length = 0;
    const res = response();
    await alertsHandler({ method: "PATCH", headers: {}, body: {
      restaurantId: "11111111-1111-4111-8111-111111111111",
      alertId: "66666666-6666-4666-8666-666666666666",
      action
    } }, res);
    assert.equal(res.statusCode, 403);
    assert.equal(queryLog.some(entry => entry.statement.includes("UPDATE operational_alerts")), false);
  }
});

test("a user cannot update alerts in another restaurant", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await alertsHandler({ method: "PATCH", headers: {}, body: {
    restaurantId: "22222222-2222-4222-8222-222222222222",
    alertId: "66666666-6666-4666-8666-666666666666",
    action: "resolve"
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(entry => entry.statement.includes("UPDATE operational_alerts")), false);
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
  assert.ok(alertQuery.statement.includes("entity_type NOT IN ('cash_closing','supplier_purchase')"));
  assert.ok(alertQuery.values.includes("11111111-1111-4111-8111-111111111111"));
});


test("staff cannot read agent task history", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await agentTasksHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(entry => entry.statement.includes("FROM agent_tasks t")), false);
});

test("owner can read only the selected restaurant's agent task history", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await agentTasksHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.tasks.length, 1);
  assert.equal(res.body.summary.completed, 1);
  const taskQuery = queryLog.find(entry => entry.statement.includes("FROM agent_tasks t"));
  assert.ok(taskQuery);
  assert.ok(taskQuery.statement.includes("t.restaurant_id = ?"));
  assert.ok(taskQuery.values.includes("11111111-1111-4111-8111-111111111111"));
});

test("staff cannot read the decision history", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await decisionHistoryHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(entry => entry.statement.includes("FROM activity_log")), false);
});

test("owner decision entries are tenant-scoped and never execute an action", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await decisionHistoryHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    title: "Revisar el mínimo de inventario",
    agentId: "jote",
    decision: "accepted",
    note: "Aprobada para revisión manual."
  } }, res);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.executionStarted, false);
  const insert = queryLog.find(entry => entry.statement.includes("INSERT INTO activity_log"));
  assert.ok(insert);
  assert.ok(insert.statement.includes("restaurant_id"));
  assert.ok(insert.values.includes("11111111-1111-4111-8111-111111111111"));
  assert.equal(insert.values.includes("decision.accepted"), true);
});

test("recording a result requires a note", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await decisionHistoryHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    title: "Revisar el mínimo de inventario",
    agentId: "jote",
    decision: "result_recorded",
    note: ""
  } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(queryLog.some(entry => entry.statement.includes("INSERT INTO activity_log")), false);
});

test("staff alert reads exclude supplier debt alerts", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await alertsHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 200);
  const query = queryLog.find(entry => entry.statement.includes("FROM operational_alerts"));
  assert.ok(query);
  assert.ok(query.statement.includes("entity_type NOT IN ('cash_closing','supplier_purchase')"));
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
  assert.ok(updateQuery.statement.includes("INSERT INTO activity_log"));
  assert.ok(updateQuery.statement.includes("FROM changed"));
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


test("structured orders calculate their total from server menu prices", async () => {
  activeUserId = "user-a";
  queryLog.length = 0;
  const res = response();
  await ordersHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    customer: "Cliente de prueba",
    idempotencyKey: "order-test-key-001",
    lines: [{ menuItemId: "55555555-5555-4555-8555-555555555555", quantity: 2 }],
    amountCop: 1
  } }, res);
  assert.equal(res.statusCode, 201);
  const insert = queryLog.find(query => query.statement.includes("INSERT INTO orders"));
  assert.ok(insert, "structured order should be inserted");
  assert.equal(insert.values[4], 30000, "server menu price must override any client-supplied total");
  assert.equal(queryLog.some(query => query.statement.includes("INSERT INTO order_lines")), true);
});

test("staff cannot confirm order payments", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await orderPaymentHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    orderId: "66666666-6666-4666-8666-666666666666",
    idempotencyKey: "payment-test-key-001",
    paymentMethod: "efectivo",
    amountCop: 15000
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("orvia_capture_order_payment")), false);
});


test("staff cannot configure product recipes", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await recipesHandler({ method: "PUT", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    menuItemId: "55555555-5555-4555-8555-555555555555",
    ingredients: [{ inventoryItemId: "33333333-3333-4333-8333-333333333333", quantityPerUnit: 1 }]
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("INSERT INTO recipes")), false);
});

test("recipe configuration rejects ingredients outside the restaurant", async () => {
  activeUserId = "user-a";
  recipeIngredientExists = false;
  queryLog.length = 0;
  const res = response();
  await recipesHandler({ method: "PUT", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    menuItemId: "55555555-5555-4555-8555-555555555555",
    ingredients: [{ inventoryItemId: "33333333-3333-4333-8333-333333333333", quantityPerUnit: 1 }]
  } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(queryLog.some(query => query.statement.includes("INSERT INTO recipes")), false);
});


test("owner can save a recipe only after ingredient ownership is verified", async () => {
  activeUserId = "user-a";
  recipeIngredientExists = true;
  queryLog.length = 0;
  const res = response();
  await recipesHandler({ method: "PUT", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    menuItemId: "55555555-5555-4555-8555-555555555555",
    instructions: "Preparar y servir",
    ingredients: [{ inventoryItemId: "33333333-3333-4333-8333-333333333333", quantityPerUnit: 0.2 }]
  } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.recipe.ingredientCount, 1);
  const saveQuery = queryLog.find(query => query.statement.includes("INSERT INTO recipes"));
  assert.ok(saveQuery, "recipe and ingredients should be persisted in one SQL statement");
  assert.ok(saveQuery.statement.includes("jsonb_to_recordset"));
  assert.ok(saveQuery.statement.includes("INSERT INTO activity_log"));
});


test("owner financial entries serialize with cash closing and audit", async () => {
  activeUserId = "user-a";
  cashDateClosed = false;
  queryLog.length = 0;
  const res = response();
  await financeHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    transactionType: "expense",
    category: "Insumos",
    description: "Compra de prueba",
    amountCop: 5000,
    paymentMethod: "efectivo"
  } }, res);
  assert.equal(res.statusCode, 201);
  const write = queryLog.find(query => query.statement.includes("WITH locked_restaurant") && query.statement.includes("INSERT INTO financial_transactions"));
  assert.ok(write, "financial entry should lock the restaurant row before checking its closing date");
  assert.ok(write.statement.includes("FOR UPDATE"));
  assert.ok(write.statement.includes("FROM cash_closings"));
  assert.ok(write.statement.includes("INSERT INTO activity_log"));
});

test("financial entries are rejected when the day has already been closed", async () => {
  activeUserId = "user-a";
  cashDateClosed = true;
  queryLog.length = 0;
  const res = response();
  await financeHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    transactionType: "expense",
    category: "Insumos",
    amountCop: 5000,
    paymentMethod: "efectivo"
  } }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.body.error.includes("caja"), true);
  cashDateClosed = false;
});


test("staff cannot read supplier purchases or balances", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await purchasesHandler({ method: "GET", query: { restaurantId: "11111111-1111-4111-8111-111111111111" }, headers: {} }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("FROM purchases")), false);
});

test("staff cannot create supplier purchases", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await purchasesHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    supplierId: "33333333-3333-4333-8333-333333333333",
    idempotencyKey: "purchase-test-0001",
    lines: [{ inventoryItemId: "44444444-4444-4444-8444-444444444444", quantity: 1, unitCostCop: 1000 }]
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("orvia_receive_purchase")), false);
});

test("staff cannot register supplier payments", async () => {
  activeUserId = "staff-a";
  queryLog.length = 0;
  const res = response();
  await purchasePaymentsHandler({ method: "POST", headers: {}, body: {
    restaurantId: "11111111-1111-4111-8111-111111111111",
    purchaseId: "33333333-3333-4333-8333-333333333333",
    idempotencyKey: "supplier-pay-0001",
    paymentMethod: "efectivo",
    amountCop: 1000
  } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(queryLog.some(query => query.statement.includes("orvia_pay_purchase")), false);
});
