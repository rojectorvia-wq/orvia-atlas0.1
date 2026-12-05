-- ORVIA Pilot Foundation — additive migration for Los Originales and future restaurants.
-- Apply ONLY to an isolated Preview/development Neon branch after db/schema.sql.
-- This migration does not alter existing orders or execute business operations.

BEGIN;

-- Supports restaurant-scoped references from financial entries to orders.
CREATE UNIQUE INDEX IF NOT EXISTS orders_restaurant_id_id_uidx
  ON orders (restaurant_id, id);

CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  price_cop BIGINT NOT NULL CHECK (price_cop > 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, id)
);
CREATE INDEX IF NOT EXISTS menu_items_restaurant_active_idx
  ON menu_items (restaurant_id, is_active, name);

CREATE TABLE IF NOT EXISTS inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  unit TEXT NOT NULL CHECK (unit IN ('unidad','g','kg','ml','l','porcion')),
  quantity NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  minimum_quantity NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (minimum_quantity >= 0),
  unit_cost_cop BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost_cop >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, name)
);
CREATE INDEX IF NOT EXISTS inventory_items_restaurant_active_idx
  ON inventory_items (restaurant_id, is_active, name);
CREATE INDEX IF NOT EXISTS inventory_items_low_stock_idx
  ON inventory_items (restaurant_id, quantity, minimum_quantity)
  WHERE is_active = TRUE;

-- Append-only movement history. The API must validate membership and calculate
-- the resulting balance transactionally before inserting a movement.
CREATE TABLE IF NOT EXISTS inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  inventory_item_id UUID NOT NULL,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('purchase','consumption','waste','adjustment')),
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_cost_cop BIGINT CHECK (unit_cost_cop IS NULL OR unit_cost_cop >= 0),
  note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (restaurant_id, inventory_item_id)
    REFERENCES inventory_items (restaurant_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS inventory_movements_item_created_idx
  ON inventory_movements (restaurant_id, inventory_item_id, created_at DESC);

CREATE TABLE IF NOT EXISTS financial_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('income','expense')),
  category TEXT NOT NULL CHECK (char_length(trim(category)) BETWEEN 2 AND 60),
  description TEXT NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  amount_cop BIGINT NOT NULL CHECK (amount_cop > 0),
  payment_method TEXT NOT NULL DEFAULT 'otro'
    CHECK (payment_method IN ('efectivo','transferencia','tarjeta','otro')),
  related_order_id UUID,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (restaurant_id, related_order_id)
    REFERENCES orders (restaurant_id, id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS financial_transactions_restaurant_date_idx
  ON financial_transactions (restaurant_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS financial_transactions_restaurant_type_date_idx
  ON financial_transactions (restaurant_id, transaction_type, occurred_at DESC);

COMMIT;
