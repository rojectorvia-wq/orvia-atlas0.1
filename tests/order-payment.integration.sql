-- Atomic order-payment workflow integration test. Disposable PostgreSQL only.
BEGIN;
DO $$
DECLARE
  r UUID;
  menu_id UUID;
  stock_id UUID;
  v_order_id UUID;
  recipe_id UUID;
  result JSONB;
  current_qty NUMERIC(14,3);
  current_status TEXT;
  count_payments INTEGER;
  count_finance INTEGER;
  count_movements INTEGER;
  low_menu UUID;
  low_stock UUID;
  low_order UUID;
  low_recipe UUID;
  failed BOOLEAN := FALSE;
BEGIN
  INSERT INTO restaurants(name) VALUES ('ORVIA PAYMENT FLOW TEST') RETURNING id INTO r;
  INSERT INTO restaurant_members(restaurant_id,clerk_user_id,role)
    VALUES (r,'test-owner','owner'), (r,'test-staff','staff');
  INSERT INTO menu_items(restaurant_id,name,price_cop)
    VALUES (r,'Hamburguesa flujo',7500) RETURNING id INTO menu_id;
  INSERT INTO inventory_items(restaurant_id,name,unit,quantity)
    VALUES (r,'Pan flujo','unidad',10) RETURNING id INTO stock_id;
  INSERT INTO orders(restaurant_id,customer,items,amount_cop,created_by)
    VALUES (r,'Cliente flujo','2 hamburguesas',15000,'test') RETURNING id INTO v_order_id;
  INSERT INTO order_lines(restaurant_id,order_id,menu_item_id,item_name_snapshot,quantity,unit_price_cop,line_total_cop)
    VALUES (r,v_order_id,menu_id,'Hamburguesa flujo',2,7500,15000);
  INSERT INTO recipes(restaurant_id,menu_item_id)
    VALUES (r,menu_id) RETURNING id INTO recipe_id;
  INSERT INTO recipe_ingredients(restaurant_id,recipe_id,inventory_item_id,quantity_per_unit)
    VALUES (r,recipe_id,stock_id,1);

  failed := FALSE;
  BEGIN
    PERFORM orvia_capture_order_payment(r,v_order_id,'payment-staff-0001','efectivo',5000,'','test-staff');
  EXCEPTION WHEN raise_exception THEN
    failed := SQLERRM = 'ORVIA_PAYMENT_FORBIDDEN';
  END;
  IF NOT failed THEN RAISE EXCEPTION 'FAIL: staff member was allowed to capture a payment'; END IF;
  SELECT count(*) INTO count_payments FROM order_payments WHERE restaurant_id=r AND order_id=v_order_id;
  IF count_payments <> 0 THEN RAISE EXCEPTION 'FAIL: forbidden staff payment created a payment row'; END IF;

  result := orvia_capture_order_payment(r,v_order_id,'payment-flow-0001','efectivo',5000,'','test-owner');
  IF result->>'paymentStatus' <> 'partial' OR (result->>'paidAmountCop')::BIGINT <> 5000 THEN
    RAISE EXCEPTION 'FAIL: first payment did not remain partial: %', result;
  END IF;
  SELECT quantity INTO current_qty FROM inventory_items WHERE restaurant_id=r AND id=stock_id;
  IF current_qty <> 10 THEN RAISE EXCEPTION 'FAIL: stock changed on partial payment'; END IF;

  result := orvia_capture_order_payment(r,v_order_id,'payment-flow-0002','transferencia',10000,'ref-2','test-owner');
  IF result->>'paymentStatus' <> 'paid' OR result->>'stockConsumed' <> 'true' THEN
    RAISE EXCEPTION 'FAIL: final payment did not complete order: %', result;
  END IF;
  SELECT quantity INTO current_qty FROM inventory_items WHERE restaurant_id=r AND id=stock_id;
  IF current_qty <> 8 THEN RAISE EXCEPTION 'FAIL: expected stock 8 after sale, got %', current_qty; END IF;

  result := orvia_capture_order_payment(r,v_order_id,'payment-flow-0002','transferencia',10000,'ref-2','test-owner');
  IF result->>'replayed' <> 'true' THEN RAISE EXCEPTION 'FAIL: retry was not idempotent'; END IF;

  failed := FALSE;
  BEGIN
    PERFORM orvia_capture_order_payment(r,v_order_id,'payment-flow-0002','transferencia',10000,'different-ref','test-owner');
  EXCEPTION WHEN raise_exception THEN
    failed := SQLERRM = 'ORVIA_IDEMPOTENCY_CONFLICT';
  END;
  IF NOT failed THEN RAISE EXCEPTION 'FAIL: idempotency key accepted a different payment reference'; END IF;
  SELECT count(*) INTO count_payments FROM order_payments WHERE restaurant_id=r AND order_id=v_order_id;
  SELECT count(*) INTO count_finance FROM financial_transactions WHERE restaurant_id=r AND related_order_id=v_order_id;
  SELECT count(*) INTO count_movements FROM inventory_movements WHERE restaurant_id=r AND source_order_id=v_order_id;
  IF count_payments <> 2 OR count_finance <> 2 OR count_movements <> 1 THEN
    RAISE EXCEPTION 'FAIL: retry duplicated side effects (payments %, finance %, movements %)', count_payments, count_finance, count_movements;
  END IF;

  -- A stock shortage must roll back the payment, ledger entry and order status together.
  INSERT INTO menu_items(restaurant_id,name,price_cop)
    VALUES (r,'Producto sin stock',4000) RETURNING id INTO low_menu;
  INSERT INTO inventory_items(restaurant_id,name,unit,quantity)
    VALUES (r,'Insumo limitado','unidad',1) RETURNING id INTO low_stock;
  INSERT INTO orders(restaurant_id,customer,items,amount_cop,created_by)
    VALUES (r,'Cliente sin stock','2 productos',8000,'test') RETURNING id INTO low_order;
  INSERT INTO order_lines(restaurant_id,order_id,menu_item_id,item_name_snapshot,quantity,unit_price_cop,line_total_cop)
    VALUES (r,low_order,low_menu,'Producto sin stock',2,4000,8000);
  INSERT INTO recipes(restaurant_id,menu_item_id)
    VALUES (r,low_menu) RETURNING id INTO low_recipe;
  INSERT INTO recipe_ingredients(restaurant_id,recipe_id,inventory_item_id,quantity_per_unit)
    VALUES (r,low_recipe,low_stock,1);

  failed := FALSE;
  BEGIN
    PERFORM orvia_capture_order_payment(r,low_order,'payment-short-0001','efectivo',8000,'','test-owner');
  EXCEPTION WHEN raise_exception THEN
    failed := SQLERRM = 'ORVIA_INSUFFICIENT_STOCK';
  END;
  IF NOT failed THEN RAISE EXCEPTION 'FAIL: insufficient stock was not rejected'; END IF;
  SELECT payment_status INTO current_status FROM orders WHERE restaurant_id=r AND id=low_order;
  SELECT quantity INTO current_qty FROM inventory_items WHERE restaurant_id=r AND id=low_stock;
  SELECT count(*) INTO count_payments FROM order_payments WHERE restaurant_id=r AND order_id=low_order;
  SELECT count(*) INTO count_finance FROM financial_transactions WHERE restaurant_id=r AND related_order_id=low_order;
  IF current_status <> 'pending' OR current_qty <> 1 OR count_payments <> 0 OR count_finance <> 0 THEN
    RAISE EXCEPTION 'FAIL: failed payment left partial writes (status %, stock %, payments %, finance %)',
      current_status,current_qty,count_payments,count_finance;
  END IF;

  RAISE NOTICE 'PASS: partial/full payment, recipe stock consumption, ledger creation, idempotent retry and insufficient-stock rollback.';
END
$$;
ROLLBACK;
