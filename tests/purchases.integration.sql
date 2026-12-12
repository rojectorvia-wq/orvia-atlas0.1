-- Purchase receiving, partial supplier payments and tenant isolation.
-- Disposable PostgreSQL only. All data is rolled back.
BEGIN;
DO $$
DECLARE
  r UUID; other_r UUID; supplier UUID; other_supplier UUID; item UUID; other_item UUID;
  result JSONB; purchase_id UUID; qty NUMERIC(14,3); paid BIGINT; balance BIGINT;
  finance_count INTEGER; movement_count INTEGER; failed BOOLEAN:=FALSE;
  lines JSONB;
BEGIN
  INSERT INTO restaurants(name) VALUES('ORVIA PURCHASE TEST A') RETURNING id INTO r;
  INSERT INTO restaurants(name) VALUES('ORVIA PURCHASE TEST B') RETURNING id INTO other_r;
  INSERT INTO restaurant_members(restaurant_id,clerk_user_id,role) VALUES
    (r,'owner-test','owner'),(r,'staff-test','staff');
  INSERT INTO suppliers(restaurant_id,name) VALUES(r,'Proveedor prueba A') RETURNING id INTO supplier;
  INSERT INTO suppliers(restaurant_id,name) VALUES(other_r,'Proveedor prueba B') RETURNING id INTO other_supplier;
  INSERT INTO inventory_items(restaurant_id,name,unit,quantity,unit_cost_cop)
    VALUES(r,'Harina compra','kg',5,2000) RETURNING id INTO item;
  INSERT INTO inventory_items(restaurant_id,name,unit,quantity,unit_cost_cop)
    VALUES(other_r,'Harina ajena','kg',20,2000) RETURNING id INTO other_item;
  lines:=jsonb_build_array(jsonb_build_object('inventoryItemId',item,'quantity',2,'unitCostCop',3000));
  result:=orvia_receive_purchase(r,supplier,'purchase-test-0001','fingerprint-1',lines,2000,'efectivo','Compra prueba','owner-test','FAC-LO-001',(now() AT TIME ZONE 'America/Bogota')::date-2);
  purchase_id:=(result->>'purchaseId')::UUID;
  IF (result->>'totalCop')::BIGINT<>6000 OR (result->>'balanceCop')::BIGINT<>4000
    OR result->>'paymentStatus'<>'partial' THEN RAISE EXCEPTION 'FAIL: purchase totals/status incorrect: %',result; END IF;
  SELECT quantity INTO qty FROM inventory_items WHERE restaurant_id=r AND id=item;
  IF qty<>7 THEN RAISE EXCEPTION 'FAIL: received stock should be 7, got %',qty; END IF;
  SELECT count(*) INTO movement_count FROM inventory_movements WHERE restaurant_id=r AND inventory_item_id=item AND note LIKE 'Recepción de compra%';
  IF movement_count<>1 THEN RAISE EXCEPTION 'FAIL: purchase stock movement missing'; END IF;
  SELECT count(*) INTO finance_count FROM financial_transactions WHERE restaurant_id=r AND purchase_payment_id IS NOT NULL;
  IF finance_count<>1 THEN RAISE EXCEPTION 'FAIL: initial payment expense missing'; END IF;
  result:=orvia_receive_purchase(r,supplier,'purchase-test-0001','fingerprint-1',lines,2000,'efectivo','Compra prueba','owner-test','FAC-LO-001',(now() AT TIME ZONE 'America/Bogota')::date-2);
  IF result->>'replayed'<>'true' THEN RAISE EXCEPTION 'FAIL: purchase retry was not idempotent'; END IF;
  SELECT quantity INTO qty FROM inventory_items WHERE restaurant_id=r AND id=item;
  IF qty<>7 THEN RAISE EXCEPTION 'FAIL: idempotent retry duplicated stock'; END IF;
  IF NOT EXISTS (SELECT 1 FROM purchases WHERE restaurant_id=r AND id=purchase_id AND invoice_number='FAC-LO-001' AND due_date=(now() AT TIME ZONE 'America/Bogota')::date-2) THEN RAISE EXCEPTION 'FAIL: invoice and due date were not stored'; END IF;
  IF NOT EXISTS (SELECT 1 FROM purchases WHERE restaurant_id=r AND id=purchase_id AND amount_paid_cop<total_cop AND due_date<(now() AT TIME ZONE 'America/Bogota')::date) THEN RAISE EXCEPTION 'FAIL: overdue purchase should be detectable'; END IF;
  result:=orvia_pay_purchase(r,purchase_id,'supplier-pay-0001','transferencia',2500,'owner-test');
  IF result->>'paymentStatus'<>'partial' OR (result->>'balanceCop')::BIGINT<>1500 THEN
    RAISE EXCEPTION 'FAIL: partial supplier payment incorrect: %',result;
  END IF;
  result:=orvia_pay_purchase(r,purchase_id,'supplier-pay-0002','efectivo',1500,'owner-test');
  IF result->>'paymentStatus'<>'paid' OR (result->>'balanceCop')::BIGINT<>0 THEN
    RAISE EXCEPTION 'FAIL: final supplier payment incorrect: %',result;
  END IF;
  SELECT amount_paid_cop INTO paid FROM purchases WHERE restaurant_id=r AND id=purchase_id;
  IF paid<>6000 THEN RAISE EXCEPTION 'FAIL: purchase paid total should be 6000'; END IF;
  SELECT COALESCE(sum(amount_cop),0) INTO paid FROM financial_transactions WHERE restaurant_id=r AND purchase_payment_id IS NOT NULL;
  IF paid<>6000 THEN RAISE EXCEPTION 'FAIL: ledger payments should total 6000, got %',paid; END IF;
  SELECT count(*) INTO finance_count FROM financial_transactions WHERE restaurant_id=r AND purchase_payment_id IS NOT NULL;
  IF finance_count<>3 THEN RAISE EXCEPTION 'FAIL: expected three distinct payment ledger entries'; END IF;
  -- Current database membership is enforced inside the same transaction as purchase/payment writes.
  failed:=FALSE;
  BEGIN
    PERFORM orvia_pay_purchase(r,purchase_id,'staff-supplier-pay-01','transferencia',500,'staff-test');
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%ORVIA_PURCHASE_FORBIDDEN%' THEN failed:=TRUE; ELSE RAISE; END IF;
  END;
  IF NOT failed THEN RAISE EXCEPTION 'FAIL: staff member recorded a supplier payment'; END IF;
  SELECT amount_paid_cop INTO paid FROM purchases WHERE restaurant_id=r AND id=purchase_id;
  IF paid<>6000 THEN RAISE EXCEPTION 'FAIL: forbidden staff payment changed purchase balance'; END IF;
  failed:=FALSE;
  BEGIN
    PERFORM orvia_receive_purchase(r,supplier,'staff-purchase-01','staff-fingerprint',
      jsonb_build_array(jsonb_build_object('inventoryItemId',item,'quantity',1,'unitCostCop',1000)),0,NULL,'','staff-test');
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM LIKE '%ORVIA_PURCHASE_FORBIDDEN%' THEN failed:=TRUE; ELSE RAISE; END IF;
  END;
  IF NOT failed THEN RAISE EXCEPTION 'FAIL: staff member received a purchase'; END IF;
  SELECT quantity INTO qty FROM inventory_items WHERE restaurant_id=r AND id=item;
  IF qty<>7 THEN RAISE EXCEPTION 'FAIL: forbidden staff purchase changed inventory'; END IF;
  -- Cross-restaurant supplier and inventory references are rejected by the function.
  failed:=FALSE;
  BEGIN
    PERFORM orvia_receive_purchase(r,other_supplier,'purchase-cross-tenant-01','fingerprint-x',
      jsonb_build_array(jsonb_build_object('inventoryItemId',item,'quantity',1,'unitCostCop',1000)),0,NULL,'','owner-test');
  EXCEPTION WHEN OTHERS THEN failed:=TRUE; END;
  IF NOT failed THEN RAISE EXCEPTION 'FAIL: foreign supplier was accepted'; END IF;
  failed:=FALSE;
  BEGIN
    PERFORM orvia_receive_purchase(r,supplier,'purchase-cross-tenant-02','fingerprint-y',
      jsonb_build_array(jsonb_build_object('inventoryItemId',other_item,'quantity',1,'unitCostCop',1000)),0,NULL,'','owner-test');
  EXCEPTION WHEN OTHERS THEN failed:=TRUE; END;
  IF NOT failed THEN RAISE EXCEPTION 'FAIL: foreign inventory item was accepted'; END IF;
  RAISE NOTICE 'PASS: purchases receive stock once, partial payments reconcile with expenses, and cross-tenant references are rejected.';
END $$;
ROLLBACK;
