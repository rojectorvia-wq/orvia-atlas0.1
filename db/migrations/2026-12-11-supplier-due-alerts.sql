-- Permit supplier purchase reminders in the shared operational alert stream.
-- Apply only after operational alerts and purchase due-date migrations.
BEGIN;
ALTER TABLE operational_alerts DROP CONSTRAINT IF EXISTS operational_alerts_rule_key_check;
ALTER TABLE operational_alerts ADD CONSTRAINT operational_alerts_rule_key_check
  CHECK (rule_key IN ('INVENTORY_LOW','INVENTORY_ZERO','CASH_VARIANCE',
    'CASH_CLOSE_MISSING','DATA_SOURCE_UNAVAILABLE','SUPPLIER_DUE'));
ALTER TABLE operational_alerts DROP CONSTRAINT IF EXISTS operational_alerts_entity_type_check;
ALTER TABLE operational_alerts ADD CONSTRAINT operational_alerts_entity_type_check
  CHECK (entity_type IN ('restaurant','inventory_item','cash_closing','supplier_purchase'));
CREATE INDEX IF NOT EXISTS operational_alerts_supplier_purchase_idx
  ON operational_alerts (restaurant_id,entity_id,status)
  WHERE entity_type='supplier_purchase';
COMMIT;
