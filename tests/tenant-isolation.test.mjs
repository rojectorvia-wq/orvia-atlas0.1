import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const files = {
  inventory: "api/inventory.js",
  movements: "api/inventory-movements.js",
  orders: "api/orders.js",
  cashClose: "api/cash-close.js",
  finance: "api/finance.js",
  menu: "api/menu.js",
  alerts: "api/alerts.js",
  agents: "api/agents.js"
};

async function source(name) {
  return readFile(new URL(`../${files[name]}`, import.meta.url), "utf8");
}

test("tenant-sensitive endpoints require membership in the requested restaurant", async () => {
  for (const name of Object.keys(files)) {
    const code = await source(name);
    assert.match(
      code,
      /FROM restaurant_members[\s\S]{0,220}restaurant_id\s*=\s*\$\{[^}]+\}[\s\S]{0,120}clerk_user_id\s*=\s*\$\{[^}]+\}/,
      `${files[name]} must verify membership using both restaurant and user IDs`
    );
  }
});

test("inventory, menu, finance and cash data reads are scoped by restaurant_id", async () => {
  const expectations = [
    ["inventory", /FROM inventory_items WHERE restaurant_id = \$\{restaurantId\}/],
    ["orders", /FROM orders WHERE restaurant_id = \$\{restaurantId\}/],
    ["movements", /WHERE id = \$\{v\.itemId\} AND restaurant_id = \$\{v\.restaurantId\}/],
    ["finance", /FROM financial_transactions WHERE restaurant_id = \$\{restaurantId\}/],
    ["menu", /FROM menu_items WHERE restaurant_id = \$\{restaurantId\}/],
    ["cashClose", /FROM cash_closings WHERE restaurant_id = \$\{restaurantId\}/],
    ["alerts", /FROM operational_alerts WHERE restaurant_id = \$\{restaurantId\}/],
    ["agents", /WHERE restaurant_id = \$\{restaurantId\} AND clerk_user_id = \$\{user\.userId\}/]
  ];
  for (const [name, pattern] of expectations) {
    assert.match(await source(name), pattern, `${files[name]} must scope its tenant data query`);
  }
});

test("tenant-owned inserts explicitly carry restaurant_id", async () => {
  const expectations = [
    ["inventory", /INSERT INTO inventory_items\s*\(id, restaurant_id,/],
    ["movements", /INSERT INTO inventory_movements\s*\(restaurant_id,/],
    ["finance", /INSERT INTO financial_transactions\s*\(id, restaurant_id,/],
    ["menu", /INSERT INTO menu_items\s*\(id, restaurant_id,/],
    ["cashClose", /INSERT INTO cash_closings\s*\([\s\S]{0,100}restaurant_id,/],
    ["alerts", /INSERT INTO operational_alerts\s*\(restaurant_id,/]
  ];
  for (const [name, pattern] of expectations) {
    assert.match(await source(name), pattern, `${files[name]} inserts must bind records to a restaurant`);
  }
});

test("staff cannot invoke the financial agent before a task is created", async () => {
  const code = await source("agents");
  const denied = code.indexOf('if (agentId === "luz" && !["owner", "manager"].includes(access[0].role))');
  const taskInsert = code.indexOf("INSERT INTO agent_tasks");
  assert.notEqual(denied, -1, "financial-agent role guard must exist");
  assert.ok(taskInsert > denied, "role guard must run before agent_tasks insertion");
});


test("order updates are scoped to the authenticated restaurant", async () => {
  const code = await source("orders");
  assert.match(code, /WHERE id = \$\{v\.orderId\} AND restaurant_id = \$\{v\.restaurantId\}/);
});


test("database constraints prevent cross-restaurant inventory and order references", async () => {
  const migration = await readFile(
    new URL("../db/migrations/2026-12-05-los-originales-pilot-foundation.sql", import.meta.url),
    "utf8"
  );
  assert.match(migration, /UNIQUE INDEX IF NOT EXISTS orders_restaurant_id_id_uidx\s+ON orders \(restaurant_id, id\)/);
  assert.match(migration, /FOREIGN KEY \(restaurant_id, inventory_item_id\)\s+REFERENCES inventory_items \(restaurant_id, id\)/);
  assert.match(migration, /FOREIGN KEY \(restaurant_id, related_order_id\)\s+REFERENCES orders \(restaurant_id, id\)/);
});
