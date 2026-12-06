-- ORVIA: supplier invoice references and due-date tracking.
-- Additive migration. Preview/test only; never apply to production without approval.
BEGIN;
ALTER TABLE purchases
  ADD COLUMN IF NOT EXISTS invoice_number TEXT CHECK (invoice_number IS NULL OR char_length(invoice_number) <= 80),
  ADD COLUMN IF NOT EXISTS due_date DATE;
CREATE INDEX IF NOT EXISTS purchases_open_due_date_idx
  ON purchases (restaurant_id,due_date)
  WHERE amount_paid_cop < total_cop AND due_date IS NOT NULL;
CREATE OR REPLACE FUNCTION orvia_receive_purchase(
  p_restaurant_id UUID,p_supplier_id UUID,p_idempotency_key TEXT,p_request_fingerprint TEXT,
  p_lines JSONB,p_amount_paid_cop BIGINT,p_payment_method TEXT,p_notes TEXT,p_actor_user_id TEXT,
  p_invoice_number TEXT,p_due_date DATE
) RETURNS JSONB LANGUAGE plpgsql AS $$
DECLARE
  v_result JSONB; v_purchase_id UUID; v_invoice TEXT:=NULLIF(trim(COALESCE(p_invoice_number,'')),'');
BEGIN
  IF length(COALESCE(p_invoice_number,''))>80 THEN
    RAISE EXCEPTION USING ERRCODE='P0001', MESSAGE='ORVIA_INVALID_PURCHASE_TERMS';
  END IF;
  v_result:=orvia_receive_purchase(p_restaurant_id,p_supplier_id,p_idempotency_key,p_request_fingerprint,
    p_lines,p_amount_paid_cop,p_payment_method,p_notes,p_actor_user_id);
  v_purchase_id:=(v_result->>'purchaseId')::UUID;
  UPDATE purchases SET invoice_number=v_invoice,due_date=p_due_date
    WHERE restaurant_id=p_restaurant_id AND id=v_purchase_id;
  IF COALESCE((v_result->>'replayed')::BOOLEAN,FALSE)=FALSE THEN
    INSERT INTO activity_log(restaurant_id,actor_user_id,event_type,detail)
      VALUES(p_restaurant_id,p_actor_user_id,'purchase.terms_saved',
        jsonb_build_object('purchaseId',v_purchase_id,'invoiceNumber',v_invoice,'dueDate',p_due_date));
  END IF;
  RETURN v_result || jsonb_build_object('invoiceNumber',v_invoice,'dueDate',p_due_date);
END $$;
COMMIT;
