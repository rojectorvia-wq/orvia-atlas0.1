#!/usr/bin/env bash
set -euo pipefail

: "${PGPASSWORD:?PGPASSWORD must be set by the workflow}"
DB_HOST="${PGHOST:-localhost}"
DB_USER="${PGUSER:-orvia_test}"
DB_NAME="${PGDATABASE:-orvia_test}"

restaurant_id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
menu_id="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
stock_id="cccccccc-cccc-4ccc-8ccc-cccccccccccc"
order_id="dddddddd-dddd-4ddd-8ddd-dddddddddddd"
recipe_id="eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee"

psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 <<SQL
INSERT INTO restaurants(id,name) VALUES ('$restaurant_id','ORVIA PAYMENT CONCURRENCY TEST');
INSERT INTO restaurant_members(restaurant_id,clerk_user_id,role)
  VALUES ('$restaurant_id','test-owner','owner');
INSERT INTO menu_items(id,restaurant_id,name,price_cop)
  VALUES ('$menu_id','$restaurant_id','Producto concurrencia',15000);
INSERT INTO inventory_items(id,restaurant_id,name,unit,quantity)
  VALUES ('$stock_id','$restaurant_id','Insumo concurrencia','unidad',10);
INSERT INTO orders(id,restaurant_id,customer,items,amount_cop,created_by)
  VALUES ('$order_id','$restaurant_id','Cliente concurrencia','1 producto',15000,'test');
INSERT INTO order_lines(restaurant_id,order_id,menu_item_id,item_name_snapshot,quantity,unit_price_cop,line_total_cop)
  VALUES ('$restaurant_id','$order_id','$menu_id','Producto concurrencia',1,15000,15000);
INSERT INTO recipes(id,restaurant_id,menu_item_id)
  VALUES ('$recipe_id','$restaurant_id','$menu_id');
INSERT INTO recipe_ingredients(restaurant_id,recipe_id,inventory_item_id,quantity_per_unit)
  VALUES ('$restaurant_id','$recipe_id','$stock_id',2);
SQL

log_one="$(mktemp)"
log_two="$(mktemp)"
set +e
psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -c \
  "SELECT orvia_capture_order_payment('$restaurant_id','$order_id','concurrency-key-0001','efectivo',15000,'','test-owner');" >"$log_one" 2>&1 &
pid_one=$!
psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -v ON_ERROR_STOP=1 -c \
  "SELECT orvia_capture_order_payment('$restaurant_id','$order_id','concurrency-key-0002','efectivo',15000,'','test-owner');" >"$log_two" 2>&1 &
pid_two=$!
wait "$pid_one"; status_one=$?
wait "$pid_two"; status_two=$?
set -e

if [[ "$status_one" -eq "$status_two" ]]; then
  cat "$log_one" "$log_two"
  echo "FAIL: expected exactly one concurrent payment to succeed."
  exit 1
fi

if ! grep -q "ORVIA_PAYMENT_EXCEEDS_BALANCE" "$log_one" "$log_two"; then
  cat "$log_one" "$log_two"
  echo "FAIL: the losing payment did not fail due to the updated balance."
  exit 1
fi

state="$(psql -h "$DB_HOST" -U "$DB_USER" -d "$DB_NAME" -At -F '|' -c \
  "SELECT
    (SELECT count(*) FROM order_payments WHERE restaurant_id='$restaurant_id' AND order_id='$order_id'),
    (SELECT count(*) FROM financial_transactions WHERE restaurant_id='$restaurant_id' AND related_order_id='$order_id'),
    (SELECT count(*) FROM inventory_movements WHERE restaurant_id='$restaurant_id' AND source_order_id='$order_id'),
    (SELECT quantity FROM inventory_items WHERE restaurant_id='$restaurant_id' AND id='$stock_id'),
    (SELECT payment_status FROM orders WHERE restaurant_id='$restaurant_id' AND id='$order_id');")"

if [[ "$state" != "1|1|1|8.000|paid" && "$state" != "1|1|1|8|paid" ]]; then
  echo "FAIL: unexpected state after concurrent capture: $state"
  cat "$log_one" "$log_two"
  exit 1
fi

rm -f "$log_one" "$log_two"
echo "PASS: concurrent captures produced one payment, one ledger entry and one stock consumption."
