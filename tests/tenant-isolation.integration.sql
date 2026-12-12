-- ORVIA tenant-isolation integration check.
-- Run ONLY against a disposable local/test PostgreSQL database after:
--   1) db/schema.sql
--   2) db/migrations/2026-12-05-los-originales-pilot-foundation.sql
-- Every inserted row is rolled back. Never point this at production or a live pilot DB.

BEGIN;

DO $$
DECLARE
  restaurant_a UUID;
  restaurant_b UUID;
  order_a UUID;
  order_b UUID;
  item_a UUID;
  item_b UUID;
  visible_count INTEGER;
BEGIN
  INSERT INTO restaurants (name) VALUES ('ORVIA TEST Restaurante A')
    RETURNING id INTO restaurant_a;
  INSERT INTO restaurants (name) VALUES ('ORVIA TEST Restaurante B')
    RETURNING id INTO restaurant_b;

  INSERT INTO orders (restaurant_id, customer, items, amount_cop, created_by)
    VALUES (restaurant_a, 'Cliente de prueba A', 'Pedido A', 12000, 'orvia-test')
    RETURNING id INTO order_a;
  INSERT INTO orders (restaurant_id, customer, items, amount_cop, created_by)
    VALUES (restaurant_b, 'Cliente de prueba B', 'Pedido B', 18000, 'orvia-test')
    RETURNING id INTO order_b;

  INSERT INTO inventory_items (restaurant_id, name, unit, quantity, minimum_quantity, unit_cost_cop)
    VALUES (restaurant_a, 'Insumo de prueba A', 'unidad', 10, 2, 1000)
    RETURNING id INTO item_a;
  INSERT INTO inventory_items (restaurant_id, name, unit, quantity, minimum_quantity, unit_cost_cop)
    VALUES (restaurant_b, 'Insumo de prueba B', 'unidad', 20, 3, 1500)
    RETURNING id INTO item_b;

  -- Same-tenant references must be accepted.
  INSERT INTO inventory_movements
    (restaurant_id, inventory_item_id, movement_type, quantity, created_by)
    VALUES (restaurant_a, item_a, 'purchase', 1, 'orvia-test');

  INSERT INTO financial_transactions
    (restaurant_id, transaction_type, category, amount_cop, related_order_id, created_by)
    VALUES (restaurant_a, 'income', 'venta', 12000, order_a, 'orvia-test');

  -- Cross-tenant inventory references must be rejected by the composite FK.
  BEGIN
    INSERT INTO inventory_movements
      (restaurant_id, inventory_item_id, movement_type, quantity, created_by)
      VALUES (restaurant_a, item_b, 'purchase', 1, 'orvia-test');
    RAISE EXCEPTION 'FAIL: cross-restaurant inventory reference was accepted';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;

  -- Cross-tenant order references must be rejected by the composite FK.
  BEGIN
    INSERT INTO financial_transactions
      (restaurant_id, transaction_type, category, amount_cop, related_order_id, created_by)
      VALUES (restaurant_a, 'income', 'venta', 18000, order_b, 'orvia-test');
    RAISE EXCEPTION 'FAIL: cross-restaurant order reference was accepted';
  EXCEPTION WHEN foreign_key_violation THEN
    NULL;
  END;

  SELECT count(*) INTO visible_count
    FROM orders WHERE restaurant_id = restaurant_a;
  IF visible_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: restaurant A expected 1 order, got %', visible_count;
  END IF;

  SELECT count(*) INTO visible_count
    FROM orders WHERE restaurant_id = restaurant_b;
  IF visible_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: restaurant B expected 1 order, got %', visible_count;
  END IF;

  RAISE NOTICE 'PASS: two restaurants remain separately scoped; same-tenant references work; cross-tenant references are rejected.';
END
$$;

ROLLBACK;
