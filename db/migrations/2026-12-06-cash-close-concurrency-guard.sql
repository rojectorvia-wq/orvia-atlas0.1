-- ORVIA — serialize financial entries against daily cash closing.
-- Apply only after the Los Originales pilot foundation migration in isolated Preview.
BEGIN;

CREATE OR REPLACE FUNCTION orvia_guard_cash_close_race()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  business_date DATE;
  lock_key BIGINT;
BEGIN
  IF TG_TABLE_NAME = 'financial_transactions' THEN
    business_date := (NEW.occurred_at AT TIME ZONE 'America/Bogota')::date;
  ELSE
    business_date := NEW.closing_date;
  END IF;

  lock_key := hashtextextended(NEW.restaurant_id::text || ':' || business_date::text, 0);
  PERFORM pg_advisory_xact_lock(lock_key);

  IF TG_TABLE_NAME = 'financial_transactions' AND EXISTS (
    SELECT 1 FROM cash_closings
    WHERE restaurant_id = NEW.restaurant_id AND closing_date = business_date
  ) THEN
    RAISE EXCEPTION 'ORVIA_CASH_ALREADY_CLOSED'
      USING ERRCODE = 'P0001', CONSTRAINT = 'orvia_cash_close_guard';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS orvia_financial_cash_close_guard ON financial_transactions;
CREATE TRIGGER orvia_financial_cash_close_guard
BEFORE INSERT ON financial_transactions
FOR EACH ROW EXECUTE FUNCTION orvia_guard_cash_close_race();

DROP TRIGGER IF EXISTS orvia_cash_closing_financial_guard ON cash_closings;
CREATE TRIGGER orvia_cash_closing_financial_guard
BEFORE INSERT ON cash_closings
FOR EACH ROW EXECUTE FUNCTION orvia_guard_cash_close_race();

COMMIT;

-- Both inserts take the same transaction-scoped advisory lock for restaurant/date.
-- If a financial entry wins, the closing waits and then sums the committed entry.
-- If the closing wins, a later financial entry waits and is rejected by the trigger.