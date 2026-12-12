-- ORVIA: purchases, stock receipt and supplier payments.
-- Preview/test only; do not apply to a live database without explicit approval.
BEGIN;
CREATE TABLE IF NOT EXISTS purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  supplier_id UUID NOT NULL,
  supplier_name_snapshot TEXT NOT NULL,
  idempotency_key TEXT NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 120),
  request_fingerprint TEXT NOT NULL,
  total_cop BIGINT NOT NULL CHECK (total_cop > 0),
  amount_paid_cop BIGINT NOT NULL DEFAULT 0 CHECK (amount_paid_cop >= 0 AND amount_paid_cop <= total_cop),
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending','partial','paid')),
  notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  received_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id,id),
  UNIQUE (restaurant_id,idempotency_key),
  FOREIGN KEY (restaurant_id,supplier_id) REFERENCES suppliers(restaurant_id,id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS purchases_restaurant_date_idx ON purchases (restaurant_id,received_at DESC);
CREATE TABLE IF NOT EXISTS purchase_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL,
  purchase_id UUID NOT NULL,
  inventory_item_id UUID NOT NULL,
  item_name_snapshot TEXT NOT NULL,
  unit TEXT NOT NULL,
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  unit_cost_cop BIGINT NOT NULL CHECK (unit_cost_cop >= 0),
  line_total_cop BIGINT NOT NULL CHECK (line_total_cop >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (restaurant_id,purchase_id) REFERENCES purchases(restaurant_id,id) ON DELETE CASCADE,
  FOREIGN KEY (restaurant_id,inventory_item_id) REFERENCES inventory_items(restaurant_id,id) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS purchase_lines_purchase_idx ON purchase_lines (restaurant_id,purchase_id);
CREATE TABLE IF NOT EXISTS purchase_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL,
  purchase_id UUID NOT NULL,
  idempotency_key TEXT NOT NULL CHECK (char_length(idempotency_key) BETWEEN 8 AND 120),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('efectivo','transferencia','tarjeta','otro')),
  amount_cop BIGINT NOT NULL CHECK (amount_cop > 0),
  received_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id,id),
  UNIQUE (restaurant_id,idempotency_key),
  FOREIGN KEY (restaurant_id,purchase_id) REFERENCES purchases(restaurant_id,id) ON DELETE RESTRICT
);
ALTER TABLE financial_transactions ADD COLUMN IF NOT EXISTS purchase_payment_id UUID;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='financial_transactions_purchase_payment_fk') THEN
    ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_purchase_payment_fk
      FOREIGN KEY (restaurant_id,purchase_payment_id) REFERENCES purchase_payments(restaurant_id,id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='financial_transactions_purchase_payment_expense_check') THEN
    ALTER TABLE financial_transactions ADD CONSTRAINT financial_transactions_purchase_payment_expense_check
      CHECK (purchase_payment_id IS NULL OR transaction_type='expense');
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS financial_transactions_purchase_payment_once_uidx
  ON financial_transactions(restaurant_id,purchase_payment_id) WHERE purchase_payment_id IS NOT NULL;

CREATE OR REPLACE FUNCTION orvia_receive_purchase(
  p_restaurant_id UUID,p_supplier_id UUID,p_idempotency_key TEXT,p_request_fingerprint TEXT,
  p_lines JSONB,p_amount_paid_cop BIGINT,p_payment_method TEXT,p_notes TEXT,p_actor_user_id TEXT
) RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  v_existing purchases%ROWTYPE; v_supplier RECORD; v_item RECORD; v_line RECORD;
  v_purchase_id UUID; v_payment_id UUID; v_total BIGINT:=0; v_line_total BIGINT;
  v_paid BIGINT:=COALESCE(p_amount_paid_cop,0); v_status TEXT;
BEGIN
  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key))<8 OR length(p_idempotency_key)>120
    OR p_request_fingerprint IS NULL OR length(p_request_fingerprint)>128
    OR p_actor_user_id IS NULL OR length(trim(p_actor_user_id))=0
    OR p_lines IS NULL OR jsonb_typeof(p_lines)<>'array' OR jsonb_array_length(p_lines)<1
    OR jsonb_array_length(p_lines)>100 OR v_paid<0 OR v_paid>1000000000000
    OR length(COALESCE(p_notes,''))>500 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_INVALID_PURCHASE';
  END IF;
  IF v_paid>0 AND (p_payment_method IS NULL OR p_payment_method NOT IN ('efectivo','transferencia','tarjeta','otro')) THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_INVALID_PURCHASE_PAYMENT';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(p_lines) AS x("inventoryItemId" UUID,quantity NUMERIC,"unitCostCop" BIGINT)
    GROUP BY "inventoryItemId" HAVING count(*)>1) THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_DUPLICATE_PURCHASE_ITEM';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_to_recordset(p_lines) AS x("inventoryItemId" UUID,quantity NUMERIC,"unitCostCop" BIGINT)
    WHERE "inventoryItemId" IS NULL OR quantity IS NULL OR quantity<=0 OR quantity>1000000000
      OR quantity<>round(quantity,3) OR "unitCostCop" IS NULL OR "unitCostCop"<0 OR "unitCostCop">1000000000) THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_INVALID_PURCHASE_LINE';
  END IF;
  PERFORM 1 FROM restaurants WHERE id=p_restaurant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_RESTAURANT_NOT_FOUND'; END IF;
  PERFORM 1 FROM restaurant_members WHERE restaurant_id=p_restaurant_id AND clerk_user_id=p_actor_user_id AND role IN ('owner','manager') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_PURCHASE_FORBIDDEN'; END IF;
  SELECT * INTO v_existing FROM purchases WHERE restaurant_id=p_restaurant_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.supplier_id<>p_supplier_id OR v_existing.request_fingerprint<>p_request_fingerprint THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_IDEMPOTENCY_CONFLICT';
    END IF;
    RETURN jsonb_build_object('purchaseId',v_existing.id,'totalCop',v_existing.total_cop,
      'amountPaidCop',v_existing.amount_paid_cop,'balanceCop',v_existing.total_cop-v_existing.amount_paid_cop,
      'paymentStatus',v_existing.payment_status,'replayed',TRUE);
  END IF;
  SELECT id,name INTO v_supplier FROM suppliers WHERE restaurant_id=p_restaurant_id AND id=p_supplier_id AND is_active=TRUE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_SUPPLIER_NOT_FOUND'; END IF;
  FOR v_line IN
    SELECT x."inventoryItemId" AS item_id,x.quantity,x."unitCostCop" AS unit_cost
    FROM jsonb_to_recordset(p_lines) AS x("inventoryItemId" UUID,quantity NUMERIC,"unitCostCop" BIGINT)
    ORDER BY x."inventoryItemId"
  LOOP
    SELECT id,name,unit INTO v_item FROM inventory_items
      WHERE restaurant_id=p_restaurant_id AND id=v_line.item_id AND is_active=TRUE FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_INVENTORY_ITEM_NOT_FOUND'; END IF;
    v_line_total:=round(v_line.quantity*v_line.unit_cost)::BIGINT;
    IF v_line_total<0 OR v_total>1000000000000-v_line_total THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_PURCHASE_TOTAL_LIMIT';
    END IF;
    v_total:=v_total+v_line_total;
  END LOOP;
  IF v_total<=0 OR v_paid>v_total THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_INVALID_PURCHASE_TOTAL'; END IF;
  IF v_paid>0 AND EXISTS (SELECT 1 FROM cash_closings WHERE restaurant_id=p_restaurant_id
    AND closing_date=(now() AT TIME ZONE 'America/Bogota')::date) THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_CASH_ALREADY_CLOSED';
  END IF;
  v_purchase_id:=gen_random_uuid();
  v_status:=CASE WHEN v_paid=0 THEN 'pending' WHEN v_paid=v_total THEN 'paid' ELSE 'partial' END;
  INSERT INTO purchases(id,restaurant_id,supplier_id,supplier_name_snapshot,idempotency_key,request_fingerprint,
    total_cop,amount_paid_cop,payment_status,notes,created_by)
  VALUES(v_purchase_id,p_restaurant_id,p_supplier_id,v_supplier.name,p_idempotency_key,p_request_fingerprint,
    v_total,v_paid,v_status,COALESCE(p_notes,''),p_actor_user_id);
  FOR v_line IN
    SELECT x."inventoryItemId" AS item_id,x.quantity,x."unitCostCop" AS unit_cost
    FROM jsonb_to_recordset(p_lines) AS x("inventoryItemId" UUID,quantity NUMERIC,"unitCostCop" BIGINT)
    ORDER BY x."inventoryItemId"
  LOOP
    SELECT id,name,unit INTO v_item FROM inventory_items
      WHERE restaurant_id=p_restaurant_id AND id=v_line.item_id AND is_active=TRUE FOR UPDATE;
    v_line_total:=round(v_line.quantity*v_line.unit_cost)::BIGINT;
    INSERT INTO purchase_lines(restaurant_id,purchase_id,inventory_item_id,item_name_snapshot,unit,quantity,unit_cost_cop,line_total_cop)
    VALUES(p_restaurant_id,v_purchase_id,v_item.id,v_item.name,v_item.unit,v_line.quantity,v_line.unit_cost,v_line_total);
    UPDATE inventory_items SET quantity=quantity+v_line.quantity,unit_cost_cop=v_line.unit_cost,updated_at=now()
      WHERE restaurant_id=p_restaurant_id AND id=v_item.id;
    INSERT INTO inventory_movements(restaurant_id,inventory_item_id,movement_type,quantity,unit_cost_cop,note,created_by)
    VALUES(p_restaurant_id,v_item.id,'purchase',v_line.quantity,v_line.unit_cost,'Recepción de compra '||v_purchase_id::TEXT,p_actor_user_id);
  END LOOP;
  IF v_paid>0 THEN
    v_payment_id:=gen_random_uuid();
    INSERT INTO purchase_payments(id,restaurant_id,purchase_id,idempotency_key,payment_method,amount_cop,received_by)
    VALUES(v_payment_id,p_restaurant_id,v_purchase_id,'initial-'||md5(p_idempotency_key),p_payment_method,v_paid,p_actor_user_id);
    INSERT INTO financial_transactions(restaurant_id,transaction_type,category,description,amount_cop,payment_method,purchase_payment_id,created_by)
    VALUES(p_restaurant_id,'expense','Compra de insumos','Abono a proveedor '||v_supplier.name,v_paid,p_payment_method,v_payment_id,p_actor_user_id);
  END IF;
  INSERT INTO activity_log(restaurant_id,actor_user_id,event_type,detail)
  VALUES(p_restaurant_id,p_actor_user_id,'purchase.received',
    jsonb_build_object('purchaseId',v_purchase_id,'supplierId',p_supplier_id,'totalCop',v_total,'amountPaidCop',v_paid,'lines',jsonb_array_length(p_lines)));
  RETURN jsonb_build_object('purchaseId',v_purchase_id,'totalCop',v_total,'amountPaidCop',v_paid,
    'balanceCop',v_total-v_paid,'paymentStatus',v_status,'replayed',FALSE);
END $$;

CREATE OR REPLACE FUNCTION orvia_pay_purchase(
  p_restaurant_id UUID,p_purchase_id UUID,p_idempotency_key TEXT,p_payment_method TEXT,
  p_amount_cop BIGINT,p_actor_user_id TEXT
) RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  v_purchase purchases%ROWTYPE; v_existing purchase_payments%ROWTYPE;
  v_payment_id UUID; v_paid BIGINT; v_status TEXT;
BEGIN
  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key))<8 OR length(p_idempotency_key)>120
    OR p_payment_method NOT IN ('efectivo','transferencia','tarjeta','otro')
    OR p_amount_cop IS NULL OR p_amount_cop<=0 OR p_actor_user_id IS NULL OR length(trim(p_actor_user_id))=0 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_INVALID_PURCHASE_PAYMENT';
  END IF;
  PERFORM 1 FROM restaurants WHERE id=p_restaurant_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_RESTAURANT_NOT_FOUND'; END IF;
  PERFORM 1 FROM restaurant_members WHERE restaurant_id=p_restaurant_id AND clerk_user_id=p_actor_user_id AND role IN ('owner','manager') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_PURCHASE_FORBIDDEN'; END IF;
  SELECT * INTO v_purchase FROM purchases WHERE restaurant_id=p_restaurant_id AND id=p_purchase_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_PURCHASE_NOT_FOUND'; END IF;
  SELECT * INTO v_existing FROM purchase_payments WHERE restaurant_id=p_restaurant_id AND idempotency_key=p_idempotency_key;
  IF FOUND THEN
    IF v_existing.purchase_id<>p_purchase_id OR v_existing.amount_cop<>p_amount_cop OR v_existing.payment_method<>p_payment_method THEN
      RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_IDEMPOTENCY_CONFLICT';
    END IF;
    RETURN jsonb_build_object('purchaseId',p_purchase_id,'paymentId',v_existing.id,
      'amountPaidCop',v_purchase.amount_paid_cop,'balanceCop',v_purchase.total_cop-v_purchase.amount_paid_cop,
      'paymentStatus',v_purchase.payment_status,'replayed',TRUE);
  END IF;
  IF EXISTS (SELECT 1 FROM cash_closings WHERE restaurant_id=p_restaurant_id
    AND closing_date=(now() AT TIME ZONE 'America/Bogota')::date) THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_CASH_ALREADY_CLOSED';
  END IF;
  IF p_amount_cop>v_purchase.total_cop-v_purchase.amount_paid_cop THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_PAYMENT_EXCEEDS_BALANCE';
  END IF;
  v_payment_id:=gen_random_uuid();
  INSERT INTO purchase_payments(id,restaurant_id,purchase_id,idempotency_key,payment_method,amount_cop,received_by)
  VALUES(v_payment_id,p_restaurant_id,p_purchase_id,p_idempotency_key,p_payment_method,p_amount_cop,p_actor_user_id);
  v_paid:=v_purchase.amount_paid_cop+p_amount_cop;
  v_status:=CASE WHEN v_paid=v_purchase.total_cop THEN 'paid' WHEN v_paid>0 THEN 'partial' ELSE 'pending' END;
  UPDATE purchases SET amount_paid_cop=v_paid,payment_status=v_status WHERE restaurant_id=p_restaurant_id AND id=p_purchase_id;
  INSERT INTO financial_transactions(restaurant_id,transaction_type,category,description,amount_cop,payment_method,purchase_payment_id,created_by)
  VALUES(p_restaurant_id,'expense','Compra de insumos','Abono a proveedor '||v_purchase.supplier_name_snapshot,
    p_amount_cop,p_payment_method,v_payment_id,p_actor_user_id);
  INSERT INTO activity_log(restaurant_id,actor_user_id,event_type,detail)
  VALUES(p_restaurant_id,p_actor_user_id,'purchase.payment_recorded',
    jsonb_build_object('purchaseId',p_purchase_id,'paymentId',v_payment_id,'amountCop',p_amount_cop,'paymentStatus',v_status));
  RETURN jsonb_build_object('purchaseId',p_purchase_id,'paymentId',v_payment_id,'amountPaidCop',v_paid,
    'balanceCop',v_purchase.total_cop-v_paid,'paymentStatus',v_status,'replayed',FALSE);
END $$;
COMMIT;
