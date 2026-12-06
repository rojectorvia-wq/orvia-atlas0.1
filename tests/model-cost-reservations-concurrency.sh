#!/usr/bin/env bash
set -euo pipefail

: "${PGPASSWORD:?PGPASSWORD must be set by the workflow}"
DB_HOST="${PGHOST:-localhost}"
DB_USER="${PGUSER:-orvia_test}"
DB_NAME="${PGDATABASE:-orvia_test}"

restaurant_id="c3000000-0000-4000-8000-000000000001"
budget_id="c4000000-0000-4000-8000-000000000001"

psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 <<SQL
INSERT INTO restaurants(id,name) VALUES ('$restaurant_id','ORVIA MODEL BUDGET CONCURRENCY');
INSERT INTO restaurant_model_budgets
  (id,restaurant_id,period_start,period_end,limit_microusd,status)
VALUES
  ('$budget_id','$restaurant_id','2026-12-01T00:00:00Z','2027-01-01T00:00:00Z',1000,'active');
INSERT INTO model_rate_cards
  (provider,model_id,version,input_usd_per_million,output_usd_per_million,
   source_url,source_checked_at,effective_from,status)
VALUES
  ('test-concurrency-provider','test-concurrency-model','v1',1,1,
   'https://example.invalid/concurrency-rates',now(),now(),'draft');
SQL

reserve_sql() {
  local key="$1"
  psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -v reservation_key="$key" <<'SQL'
BEGIN;
SELECT set_config('orvia.reservation_key', :'reservation_key', true);
DO $
DECLARE
  b RECORD;
  requested BIGINT := 700;
  reservation_key TEXT := current_setting('orvia.reservation_key', true);
BEGIN
  -- psql variable is passed via set_config below by the session wrapper.
  SELECT id, limit_microusd, spent_microusd, reserved_microusd
    INTO b
    FROM restaurant_model_budgets
   WHERE id = 'c4000000-0000-4000-8000-000000000001'
     AND restaurant_id = 'c3000000-0000-4000-8000-000000000001'
     AND status = 'active'
   FOR UPDATE;
  PERFORM pg_sleep(1);
  IF b.spent_microusd + b.reserved_microusd + requested > b.limit_microusd THEN
    RAISE EXCEPTION 'ORVIA_BUDGET_EXCEEDED';
  END IF;
  UPDATE restaurant_model_budgets
     SET reserved_microusd = reserved_microusd + requested, updated_at = now()
   WHERE id = b.id;
  INSERT INTO model_cost_reservations
    (restaurant_id,budget_id,idempotency_key,provider,model_id,rate_card_version,reserved_microusd,status)
  VALUES
    ('c3000000-0000-4000-8000-000000000001',
     'c4000000-0000-4000-8000-000000000001',
     reservation_key,'test-concurrency-provider','test-concurrency-model','v1',700,'reserved');
END $$;
COMMIT;
SQL
}

log_one="$(mktemp)"
log_two="$(mktemp)"
set +e
reserve_sql "parallel-reservation-a" >"$log_one" 2>&1 &
pid_one=$!
reserve_sql "parallel-reservation-b" >"$log_two" 2>&1 &
pid_two=$!
wait "$pid_one"; status_one=$?
wait "$pid_two"; status_two=$?
set -e

if [[ "$status_one" -eq "$status_two" ]]; then
  cat "$log_one" "$log_two"
  echo "FAIL: expected one reservation to succeed and one to exceed budget."
  exit 1
fi

if ! grep -q "ORVIA_BUDGET_EXCEEDED" "$log_one" "$log_two"; then
  cat "$log_one" "$log_two"
  echo "FAIL: losing reservation did not fail due to budget."
  exit 1
fi

state="$(psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -At -F '|' -c \
  "SELECT
    (SELECT count(*) FROM model_cost_reservations WHERE budget_id='$budget_id'),
    (SELECT reserved_microusd FROM restaurant_model_budgets WHERE id='$budget_id'),
    (SELECT spent_microusd FROM restaurant_model_budgets WHERE id='$budget_id');")"

if [[ "$state" != "1|700|0" ]]; then
  echo "FAIL: unexpected concurrent reservation state: $state"
  cat "$log_one" "$log_two"
  exit 1
fi

rm -f "$log_one" "$log_two"
echo "PASS: two concurrent reservations serialized; only one 700-microUSD reservation fit the 1000-microUSD budget."
