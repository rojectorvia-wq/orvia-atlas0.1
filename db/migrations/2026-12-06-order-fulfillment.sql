-- ORVIA order fulfillment foundation.
-- Additive only. Apply to disposable Preview PostgreSQL after the pilot foundation migration.
-- This creates the data model; APIs must still enforce atomic order/payment/stock workflows.

BEGIN;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT,
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending','partial','paid','refunded')),
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS orders_restaurant_idempotency_uidx
  ON orders (restaurant_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE TABLE IF NOT EXISTS order_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL,
  menu_item_id UUID NOT NULL,
  item_name_snapshot TEXT NOT NULL CHECK (char_length(trim(item_name_snapshot)) BETWEEN 2 AND 100),
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_price_cop BIGINT NOT NULL CHECK (unit_price_cop > 0),
  line_total_cop BIGINT NOT NULL CHECK (line_total_cop > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES orders (restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES menu_items (restaurant_id, id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS order_lines_restaurant_order_idx
  ON order_lines (restaurant_id, order_id);

CREATE TABLE IF NOT EXISTS recipes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL,
  instructions TEXT NOT NULL DEFAULT '' CHECK (char_length(instructions) <= 1000),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, menu_item_id),
  UNIQUE (restaurant_id, id),
  FOREIGN KEY (restaurant_id, menu_item_id)
    REFERENCES menu_items (restaurant_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  recipe_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  quantity_per_unit NUMERIC(14,3) NOT NULL CHECK (quantity_per_unit > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (restaurant_id, recipe_id)
    REFERENCES recipes (restaurant_id, id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES inventory_items (restaurant_id, id) ON DELETE RESTRICT,
  UNIQUE (restaurant_id, recipe_id, inventory_item_id)
);
CREATE INDEX IF NOT EXISTS recipe_ingredients_inventory_idx
  ON recipe_ingredients (restaurant_id, inventory_item_id);

CREATE TABLE IF NOT EXISTS order_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  order_id UUID NOT NULL,
  idempotency_key TEXT NOT NULL,
  payment_method TEXT NOT NULL
    CHECK (payment_method IN ('efectivo','transferencia','tarjeta','otro')),
  amount_cop BIGINT NOT NULL CHECK (amount_cop > 0),
  payment_reference TEXT NOT NULL DEFAULT '' CHECK (char_length(payment_reference) <= 120),
  received_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (restaurant_id, order_id)
    REFERENCES orders (restaurant_id, id) ON DELETE RESTRICT,
  UNIQUE (restaurant_id, idempotency_key)
);
CREATE INDEX IF NOT EXISTS order_payments_restaurant_order_idx
  ON order_payments (restaurant_id, order_id, created_at);

ALTER TABLE inventory_movements
  ADD COLUMN IF NOT EXISTS source_order_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'inventory_movements_source_order_fk'
  ) THEN
    ALTER TABLE inventory_movements
      ADD CONSTRAINT inventory_movements_source_order_fk
      FOREIGN KEY (restaurant_id, source_order_id)
      REFERENCES orders (restaurant_id, id) ON DELETE RESTRICT;
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS inventory_order_consumption_once_uidx
  ON inventory_movements (restaurant_id, source_order_id, inventory_item_id)
  WHERE movement_type = 'consumption' AND source_order_id IS NOT NULL;

COMMIT;
