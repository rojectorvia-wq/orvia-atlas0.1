const MAX_MENU_ITEMS = 80;
const MAX_INVENTORY_ITEMS = 100;

export function buildRestaurantSnapshot({ orderSummary = {}, menuItems = [], inventoryItems = [], financeSummary = {}, latestClosing = null, availability = {} } = {}) {
  return {
    orders: orderSummary,
    menu: {
      available: availability.menu !== false,
      items: menuItems.slice(0, MAX_MENU_ITEMS).map(item => ({
        name: String(item.name || "").slice(0, 100),
        description: String(item.description || "").slice(0, 180),
        priceCop: Number(item.priceCop || 0),
        isActive: Boolean(item.isActive)
      }))
    },
    inventory: {
      available: availability.inventory !== false,
      items: inventoryItems.slice(0, MAX_INVENTORY_ITEMS).map(item => ({
        name: String(item.name || "").slice(0, 100),
        unit: String(item.unit || "").slice(0, 16),
        quantity: Number(item.quantity || 0),
        minimumQuantity: Number(item.minimumQuantity || 0),
        lowStock: Boolean(item.lowStock)
      }))
    },
    finances: {
      available: availability.finance !== false,
      todayIncomeCop: Number(financeSummary.todayIncomeCop || 0),
      todayExpenseCop: Number(financeSummary.todayExpenseCop || 0),
      todayNetCop: Number(financeSummary.todayIncomeCop || 0) - Number(financeSummary.todayExpenseCop || 0),
      timezone: "America/Bogota"
    },
    latestCashClosing: latestClosing ? {
      closingDate: String(latestClosing.closingDate || ""),
      expectedCashCop: Number(latestClosing.expectedCashCop || 0),
      countedCashCop: Number(latestClosing.countedCashCop || 0),
      differenceCop: Number(latestClosing.differenceCop || 0)
    } : null
  };
}
