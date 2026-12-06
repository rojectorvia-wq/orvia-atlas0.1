-- ORVIA operational alerts — additive migration.
-- Apply only after the pilot foundation migration in an isolated Neon Preview branch.
BEGIN;

CREATE TABLE IF NOT EXISTS operational_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  rule_key TEXT NOT NULL CHECK (rule_key IN (
    'INVENTORY_LOW','INVENTORY_ZERO','CASH_VARIANCE',
    'CASH_CLOSE_MISSING','DATA_SOURCE_UNAVAILABLE'
  )),
  entity_type TEXT NOT NULL DEFAULT 'restaurant'
    CHECK (entity_type IN ('restaurant','inventory_item','cash_closing')),
  entity_id UUID,
  severity TEXT NOT NULL CHECK (severity IN ('info','warning','critical')),
  status TEXT NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','acknowledged','resolved')),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 2 AND 120),
  message TEXT NOT NULL CHECK (char_length(message) BETWEEN 2 AND 500),
  dedupe_key TEXT NOT NULL CHECK (char_length(dedupe_key) BETWEEN 3 AND 180),
  detected_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  acknowledged_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, dedupe_key)
);

CREATE INDEX IF NOT EXISTS operational_alerts_restaurant_status_idx
  ON operational_alerts (restaurant_id, status, severity, detected_at DESC);

CREATE INDEX IF NOT EXISTS operational_alerts_restaurant_detected_idx
  ON operational_alerts (restaurant_id, detected_at DESC);

COMMIT;
