-- ORVIA payment-to-ledger integrity.
-- Additive only; run on disposable Preview PostgreSQL in CI. Never apply to production implicitly.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS order_payments_restaurant_id_id_uidx
  ON order_payments (restaurant_id, id);

ALTER TABLE financial_transactions
  ADD COLUMN IF NOT EXISTS order_payment_id UUID;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'financial_transactions_order_payment_fk'
  ) THEN
    ALTER TABLE financial_transactions
      ADD CONSTRAINT financial_transactions_order_payment_fk
      FOREIGN KEY (restaurant_id, order_payment_id)
      REFERENCES order_payments (restaurant_id, id) ON DELETE RESTRICT;
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'financial_transactions_payment_income_check'
  ) THEN
    ALTER TABLE financial_transactions
      ADD CONSTRAINT financial_transactions_payment_income_check
      CHECK (order_payment_id IS NULL OR transaction_type = 'income');
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS financial_transactions_payment_once_uidx
  ON financial_transactions (restaurant_id, order_payment_id)
  WHERE order_payment_id IS NOT NULL;

COMMIT;
