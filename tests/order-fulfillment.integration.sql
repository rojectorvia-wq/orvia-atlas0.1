-- Order fulfillment schema invariants. Disposable PostgreSQL only.
-- Run after db/schema.sql and both ORVIA pilot migrations.
BEGIN;
DO $$
DECLARE
  r_a UUID;
  r_b UUID;
  menu_a UUID;
  menu_b UUID;
  item_a UUID;
  item_b UUID;
  order_a UUID;
  recipe_a UUID;
  visible_count INTEGER;
BEGIN
  INSERT INTO restaurants(name) VALUES ('ORVIA ORDER TEST A') RETURNING id INTO r_a;
  INSERT INTO restaurants(name) VALUES ('ORVIA ORDER TEST B') RETURNING id INTO r_b;

  INSERT INTO menu_items(restaurant_id,name,price_cop)
    VALUES (r_a,'Hamburguesa prueba',15000) RETURNING id INTO menu_a;
  INSERT INTO menu_items(restaurant_id,name,price_cop)
    VALUES (r_b,'Producto ajeno',12000) RETURNING id INTO menu_b;
  INSERT INTO inventory_items(restaurant_id,name,unit,quantity)
    VALUES (r_a,'Pan prueba','unidad',20) RETURNING id INTO item_a;
  INSERT INTO inventory_items(restaurant_id,name,unit,quantity)
    VALUES (r_b,'Pan ajeno','unidad',20) RETURNING id INTO item_b;
  INSERT INTO orders(restaurant_id,customer,items,amount_cop,created_by,idempotency_key)
    VALUES (r_a,'Cliente prueba','Hamburguesa prueba',15000,'test','order-once')
    RETURNING id INTO order_a;

  INSERT INTO order_lines(restaurant_id,order_id,menu_item_id,item_name_snapshot,quantity,unit_price_cop,line_total_cop)
    VALUES (r_a,order_a,menu_a,'Hamburguesa prueba',1,15000,15000);

  INSERT INTO recipes(restaurant_id,menu_item_id)
    VALUES (r_a,menu_a) RETURNING id INTO recipe_a;
  INSERT INTO recipe_ingredients(restaurant_id,recipe_id,inventory_item_id,quantity_per_unit)
    VALUES (r_a,recipe_a,item_a,1);

  INSERT INTO order_payments(restaurant_id,order_id,idempotency_key,payment_method,amount_cop,received_by)
    VALUES (r_a,order_a,'payment-once','efectivo',15000,'test');

  -- Order and payment retries must be idempotent at the database boundary.
  BEGIN
    INSERT INTO orders(restaurant_id,customer,items,amount_cop,created_by,idempotency_key)
      VALUES (r_a,'Cliente repetido','Hamburguesa prueba',15000,'test','order-once');
    RAISE EXCEPTION 'FAIL: duplicate order idempotency key accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO order_payments(restaurant_id,order_id,idempotency_key,payment_method,amount_cop,received_by)
      VALUES (r_a,order_a,'payment-once','efectivo',15000,'test');
    RAISE EXCEPTION 'FAIL: duplicate payment idempotency key accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  -- Cross-tenant menu, recipe and payment references must be rejected.
  BEGIN
    INSERT INTO order_lines(restaurant_id,order_id,menu_item_id,item_name_snapshot,quantity,unit_price_cop,line_total_cop)
      VALUES (r_a,order_a,menu_b,'Producto ajeno',1,12000,12000);
    RAISE EXCEPTION 'FAIL: cross-tenant menu item accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO recipe_ingredients(restaurant_id,recipe_id,inventory_item_id,quantity_per_unit)
      VALUES (r_a,recipe_a,item_b,1);
    RAISE EXCEPTION 'FAIL: cross-tenant recipe ingredient accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO order_payments(restaurant_id,order_id,idempotency_key,payment_method,amount_cop,received_by)
      VALUES (r_b,order_a,'foreign-payment','efectivo',15000,'test');
    RAISE EXCEPTION 'FAIL: cross-tenant payment reference accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  -- A captured payment can be linked to exactly one finance income row.
  INSERT INTO financial_transactions (
    restaurant_id, transaction_type, category, description, amount_cop,
    payment_method, related_order_id, order_payment_id, created_by
  )
  SELECT r_a, 'income', 'Venta', 'Pago de prueba', amount_cop,
    payment_method, order_id, id, 'test'
  FROM order_payments WHERE restaurant_id = r_a AND order_id = order_a;

  BEGIN
    INSERT INTO financial_transactions (
      restaurant_id, transaction_type, category, description, amount_cop,
      payment_method, related_order_id, order_payment_id, created_by
    )
    SELECT r_a, 'income', 'Venta', 'Pago duplicado', amount_cop,
      payment_method, order_id, id, 'test'
    FROM order_payments WHERE restaurant_id = r_a AND order_id = order_a;
    RAISE EXCEPTION 'FAIL: payment linked to more than one finance entry';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  BEGIN
    INSERT INTO financial_transactions (
      restaurant_id, transaction_type, category, description, amount_cop,
      payment_method, related_order_id, order_payment_id, created_by
    )
    SELECT r_b, 'income', 'Venta', 'Pago de otro restaurante', amount_cop,
      payment_method, order_id, id, 'test'
    FROM order_payments WHERE restaurant_id = r_a AND order_id = order_a;
    RAISE EXCEPTION 'FAIL: cross-tenant payment linked to finance entry';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;

  -- The same order cannot consume the same stock item twice.
  INSERT INTO inventory_movements(restaurant_id,inventory_item_id,movement_type,quantity,created_by,source_order_id)
    VALUES (r_a,item_a,'consumption',1,'test',order_a);
  BEGIN
    INSERT INTO inventory_movements(restaurant_id,inventory_item_id,movement_type,quantity,created_by,source_order_id)
      VALUES (r_a,item_a,'consumption',1,'test',order_a);
    RAISE EXCEPTION 'FAIL: duplicate order consumption accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;

  SELECT count(*) INTO visible_count FROM order_payments
    WHERE restaurant_id = r_a AND order_id = order_a;
  IF visible_count <> 1 THEN
    RAISE EXCEPTION 'FAIL: expected one payment row, got %', visible_count;
  END IF;
  RAISE NOTICE 'PASS: order lines, recipes and payments are tenant-scoped; duplicate stock consumption is rejected.';
END
$$;
ROLLBACK;
