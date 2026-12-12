-- Integración del ledger de costes en PostgreSQL real (contenedor efímero de CI).
-- Todo se revierte al terminar; no deja datos persistentes.
BEGIN;

INSERT INTO public.restaurants (id, name)
VALUES ('c1000000-0000-4000-8000-000000000001', 'ORVIA cost ledger test');

INSERT INTO public.restaurant_model_budgets
  (id, restaurant_id, period_start, period_end, limit_microusd, status)
VALUES
  ('c2000000-0000-4000-8000-000000000001',
   'c1000000-0000-4000-8000-000000000001',
   '2026-12-01T00:00:00Z', '2027-01-01T00:00:00Z', 1000, 'active');

INSERT INTO public.model_rate_cards
  (provider, model_id, version, input_usd_per_million, output_usd_per_million,
   source_url, source_checked_at, effective_from, status)
VALUES
  ('test-provider', 'test-model', 'test-v1', 1, 1,
   'https://example.invalid/rates', now(), now(), 'draft');

-- Una reserva válida debe quedar ligada al mismo restaurante y a una tarifa existente.
INSERT INTO public.model_cost_reservations
  (restaurant_id, budget_id, idempotency_key, provider, model_id,
   rate_card_version, reserved_microusd, status)
VALUES
  ('c1000000-0000-4000-8000-000000000001',
   'c2000000-0000-4000-8000-000000000001',
   'integration-settle-1', 'test-provider', 'test-model', 'test-v1', 200, 'reserved');

UPDATE public.restaurant_model_budgets
   SET reserved_microusd = 200
 WHERE id = 'c2000000-0000-4000-8000-000000000001';

-- El gasto real (350) supera la reserva (200): registrar el importe íntegro.
UPDATE public.restaurant_model_budgets
   SET spent_microusd = spent_microusd + 350,
       reserved_microusd = reserved_microusd - 200
 WHERE id = 'c2000000-0000-4000-8000-000000000001';
UPDATE public.model_cost_reservations
   SET status = 'settled', actual_microusd = 350, settled_at = now()
 WHERE idempotency_key = 'integration-settle-1';

DO $$
DECLARE b RECORD; r RECORD;
BEGIN
  SELECT spent_microusd, reserved_microusd INTO b
    FROM public.restaurant_model_budgets
   WHERE id = 'c2000000-0000-4000-8000-000000000001';
  IF b.spent_microusd <> 350 OR b.reserved_microusd <> 0 THEN
    RAISE EXCEPTION 'Settlement accounting mismatch: spent %, reserved %',
      b.spent_microusd, b.reserved_microusd;
  END IF;
  SELECT status, actual_microusd INTO r
    FROM public.model_cost_reservations
   WHERE idempotency_key = 'integration-settle-1';
  IF r.status <> 'settled' OR r.actual_microusd <> 350 THEN
    RAISE EXCEPTION 'Settlement ledger row mismatch';
  END IF;
END $$;

-- Un resultado ambiguo conserva la reserva; no se libera automáticamente.
INSERT INTO public.model_cost_reservations
  (restaurant_id, budget_id, idempotency_key, provider, model_id,
   rate_card_version, reserved_microusd, status)
VALUES
  ('c1000000-0000-4000-8000-000000000001',
   'c2000000-0000-4000-8000-000000000001',
   'integration-unknown-1', 'test-provider', 'test-model', 'test-v1', 75, 'unknown');
UPDATE public.restaurant_model_budgets
   SET reserved_microusd = reserved_microusd + 75
 WHERE id = 'c2000000-0000-4000-8000-000000000001';

DO $$
DECLARE b RECORD;
BEGIN
  SELECT reserved_microusd INTO b
    FROM public.restaurant_model_budgets
   WHERE id = 'c2000000-0000-4000-8000-000000000001';
  IF b.reserved_microusd <> 75 THEN
    RAISE EXCEPTION 'Unknown outcome must retain its reservation';
  END IF;
END $$;

-- La clave idempotente no puede duplicarse dentro del mismo presupuesto/restaurante.
DO $$
BEGIN
  BEGIN
    INSERT INTO public.model_cost_reservations
      (restaurant_id, budget_id, idempotency_key, provider, model_id,
       rate_card_version, reserved_microusd, status)
    VALUES
      ('c1000000-0000-4000-8000-000000000001',
       'c2000000-0000-4000-8000-000000000001',
       'integration-settle-1', 'test-provider', 'test-model', 'test-v1', 200, 'reserved');
    RAISE EXCEPTION 'Duplicate idempotency key unexpectedly accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END $$;

ROLLBACK;
