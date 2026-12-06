import test from "node:test";
import assert from "node:assert/strict";
import { buildRestaurantSnapshot } from "../api/_lib/restaurant-context.mjs";

test("restaurant snapshot limits records and excludes customer/order free text", () => {
  const snapshot = buildRestaurantSnapshot({
    orderSummary: { totalOrders: 3 },
    menuItems: Array.from({ length: 90 }, (_, i) => ({ name: `Item ${i}`, description: "desc", priceCop: 5000, isActive: true })),
    inventoryItems: [{ name: "Pan", unit: "unidad", quantity: 2, minimumQuantity: 3, lowStock: true, customer: "private" }],
    financeSummary: { todayIncomeCop: 12000, todayExpenseCop: 4000 },
    latestClosing: { closingDate: "2026-12-05", expectedCashCop: 8000, countedCashCop: 7500, differenceCop: -500 }
  });
  assert.equal(snapshot.menu.items.length, 80);
  assert.equal(snapshot.inventory.items[0].lowStock, true);
  assert.equal("customer" in snapshot.inventory.items[0], false);
  assert.equal(snapshot.finances.todayNetCop, 8000);
  assert.equal(snapshot.latestCashClosing.differenceCop, -500);
  assert.equal("customer" in snapshot, false);
});

test("restaurant snapshot marks unavailable tables explicitly", () => {
  const snapshot = buildRestaurantSnapshot({ availability: { menu: false, inventory: false, finance: false } });
  assert.equal(snapshot.menu.available, false);
  assert.equal(snapshot.inventory.available, false);
  assert.equal(snapshot.finances.available, false);
});
