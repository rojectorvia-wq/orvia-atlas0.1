-- Atomic payment capture for ORVIA.
-- All writes happen inside one PostgreSQL function statement/transaction.
CREATE OR REPLACE FUNCTION orvia_capture_order_payment(
  p_restaurant_id UUID,
  p_order_id UUID,
  p_idempotency_key TEXT,
  p_payment_method TEXT,
  p_amount_cop BIGINT,
  p_payment_reference TEXT,
  p_actor_user_id TEXT
) RETURNS JSONB
LANGUAGE plpgsql
AS $$
DECLARE
  v_order RECORD;
  v_existing RECORD;
  v_actor_role TEXT;
  v_paid_before BIGINT;
  v_paid_after BIGINT;
  v_payment_id UUID;
  v_status TEXT;
  v_req RECORD;
  v_available NUMERIC(14,3);
  v_stock_consumed BOOLEAN := FALSE;
  v_missing_recipe BOOLEAN;
BEGIN
  IF p_idempotency_key IS NULL OR length(trim(p_idempotency_key)) < 8 OR length(p_idempotency_key) > 120 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_INVALID_IDEMPOTENCY_KEY';
  END IF;
  IF p_payment_method IS NULL OR p_payment_method NOT IN ('efectivo','transferencia','tarjeta','otro')
    OR p_amount_cop IS NULL OR p_amount_cop <= 0
    OR p_actor_user_id IS NULL OR length(trim(p_actor_user_id)) = 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_INVALID_PAYMENT';
  END IF;
  IF p_payment_reference IS NOT NULL AND length(p_payment_reference) > 120 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_INVALID_PAYMENT_REFERENCE';
  END IF;

  -- Revalidate privileged membership inside the same transaction as payment capture.
  -- Locking the membership row serializes this operation with concurrent role changes.
  SELECT role INTO v_actor_role
    FROM restaurant_members
    WHERE restaurant_id = p_restaurant_id
      AND clerk_user_id = p_actor_user_id
    FOR UPDATE;
  IF NOT FOUND OR v_actor_role NOT IN ('owner','manager') THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_PAYMENT_FORBIDDEN';
  END IF;

  -- Serialize all payment captures for this restaurant, then this order.
  PERFORM 1 FROM restaurants WHERE id = p_restaurant_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_RESTAURANT_NOT_FOUND';
  END IF;

  SELECT id, amount_cop, payment_status
    INTO v_order
    FROM orders
    WHERE id = p_order_id AND restaurant_id = p_restaurant_id
    FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_ORDER_NOT_FOUND';
  END IF;

  SELECT id, order_id, amount_cop, payment_method, payment_reference
    INTO v_existing
    FROM order_payments
    WHERE restaurant_id = p_restaurant_id AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.order_id <> p_order_id
      OR v_existing.amount_cop <> p_amount_cop
      OR v_existing.payment_method <> p_payment_method
      OR v_existing.payment_reference <> COALESCE(p_payment_reference,'') THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_IDEMPOTENCY_CONFLICT';
    END IF;
    SELECT COALESCE(SUM(amount_cop),0)::BIGINT INTO v_paid_after
      FROM order_payments WHERE restaurant_id = p_restaurant_id AND order_id = p_order_id;
    RETURN jsonb_build_object(
      'paymentId', v_existing.id, 'orderId', p_order_id,
      'paymentStatus', v_order.payment_status, 'paidAmountCop', v_paid_after,
      'amountCop', v_order.amount_cop, 'replayed', TRUE, 'stockConsumed', v_order.payment_status = 'paid'
    );
  END IF;

  -- Structured orders only: the payable total must match the server-priced lines.
  IF NOT EXISTS (SELECT 1 FROM order_lines WHERE restaurant_id = p_restaurant_id AND order_id = p_order_id)
    OR (SELECT COALESCE(SUM(line_total_cop),0) FROM order_lines
        WHERE restaurant_id = p_restaurant_id AND order_id = p_order_id) <> v_order.amount_cop THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_ORDER_LINES_TOTAL_MISMATCH';
  END IF;

  -- A closed local business day is immutable.
  IF EXISTS (
    SELECT 1 FROM cash_closings
    WHERE restaurant_id = p_restaurant_id
      AND closing_date = (now() AT TIME ZONE 'America/Bogota')::date
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_CASH_ALREADY_CLOSED';
  END IF;

  SELECT COALESCE(SUM(amount_cop),0)::BIGINT INTO v_paid_before
    FROM order_payments WHERE restaurant_id = p_restaurant_id AND order_id = p_order_id;
  IF p_amount_cop > v_order.amount_cop - v_paid_before THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_PAYMENT_EXCEEDS_BALANCE';
  END IF;

  INSERT INTO order_payments (
    restaurant_id, order_id, idempotency_key, payment_method,
    amount_cop, payment_reference, received_by
  ) VALUES (
    p_restaurant_id, p_order_id, p_idempotency_key, p_payment_method,
    p_amount_cop, COALESCE(p_payment_reference,''), p_actor_user_id
  ) RETURNING id INTO v_payment_id;

  v_paid_after := v_paid_before + p_amount_cop;
  v_status := CASE
    WHEN v_paid_after = v_order.amount_cop THEN 'paid'
    WHEN v_paid_after > 0 THEN 'partial'
    ELSE 'pending'
  END;

  -- Consume recipes exactly once, only when the order becomes fully paid.
  IF v_status = 'paid' AND v_order.payment_status <> 'paid' THEN
    SELECT EXISTS (
      SELECT 1
      FROM order_lines ol
      LEFT JOIN recipes r
        ON r.restaurant_id = ol.restaurant_id
        AND r.menu_item_id = ol.menu_item_id
        AND r.is_active = TRUE
      WHERE ol.restaurant_id = p_restaurant_id
        AND ol.order_id = p_order_id
        AND (r.id IS NULL OR NOT EXISTS (
          SELECT 1 FROM recipe_ingredients ri
          WHERE ri.restaurant_id = r.restaurant_id AND ri.recipe_id = r.id
        ))
    ) INTO v_missing_recipe;
    IF v_missing_recipe THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_RECIPE_MISSING';
    END IF;

    FOR v_req IN
      SELECT ri.inventory_item_id,
        SUM(ol.quantity * ri.quantity_per_unit)::NUMERIC(14,3) AS required_quantity
      FROM order_lines ol
      JOIN recipes r
        ON r.restaurant_id = ol.restaurant_id
        AND r.menu_item_id = ol.menu_item_id
        AND r.is_active = TRUE
      JOIN recipe_ingredients ri
        ON ri.restaurant_id = r.restaurant_id AND ri.recipe_id = r.id
      WHERE ol.restaurant_id = p_restaurant_id AND ol.order_id = p_order_id
      GROUP BY ri.inventory_item_id
      ORDER BY ri.inventory_item_id
    LOOP
      SELECT quantity INTO v_available
      FROM inventory_items
      WHERE restaurant_id = p_restaurant_id
        AND id = v_req.inventory_item_id
        AND is_active = TRUE
      FOR UPDATE;
      IF NOT FOUND OR v_available < v_req.required_quantity THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'ORVIA_INSUFFICIENT_STOCK';
      END IF;

      UPDATE inventory_items
      SET quantity = quantity - v_req.required_quantity, updated_at = now()
      WHERE restaurant_id = p_restaurant_id AND id = v_req.inventory_item_id;

      INSERT INTO inventory_movements (
        restaurant_id, inventory_item_id, movement_type, quantity,
        note, created_by, source_order_id
      ) VALUES (
        p_restaurant_id, v_req.inventory_item_id, 'consumption',
        v_req.required_quantity, 'Consumo automático por pedido pagado',
        p_actor_user_id, p_order_id
      );
    END LOOP;
    v_stock_consumed := TRUE;
  END IF;

  INSERT INTO financial_transactions (
    restaurant_id, transaction_type, category, description, amount_cop,
    payment_method, related_order_id, order_payment_id, created_by
  ) VALUES (
    p_restaurant_id, 'income', 'Venta', 'Pago de pedido ' || p_order_id::TEXT,
    p_amount_cop, p_payment_method, p_order_id, v_payment_id, p_actor_user_id
  );

  UPDATE orders
  SET payment_status = v_status,
      paid_at = CASE WHEN v_status = 'paid' THEN COALESCE(paid_at, now()) ELSE paid_at END,
      updated_at = now()
  WHERE restaurant_id = p_restaurant_id AND id = p_order_id;

  INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
  VALUES (
    p_restaurant_id, p_actor_user_id, 'order.payment_captured',
    jsonb_build_object(
      'orderId', p_order_id, 'paymentId', v_payment_id,
      'amountCop', p_amount_cop, 'paymentMethod', p_payment_method,
      'paymentStatus', v_status, 'stockConsumed', v_stock_consumed
    )
  );

  RETURN jsonb_build_object(
    'paymentId', v_payment_id, 'orderId', p_order_id,
    'paymentStatus', v_status, 'paidAmountCop', v_paid_after,
    'amountCop', v_order.amount_cop, 'replayed', FALSE,
    'stockConsumed', v_stock_consumed
  );
END;
$$;
