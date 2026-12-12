-- ORVIA task queue foundation. This migration is applied only in disposable CI until explicitly approved.
ALTER TABLE agent_tasks
  ADD COLUMN IF NOT EXISTS attempt_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_attempts INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS available_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS lease_owner TEXT,
  ADD COLUMN IF NOT EXISTS lease_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS finished_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS dedupe_key TEXT;

DO $orvia$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_tasks_attempt_count_check' AND conrelid = 'agent_tasks'::regclass) THEN
    ALTER TABLE agent_tasks ADD CONSTRAINT agent_tasks_attempt_count_check CHECK (attempt_count >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_tasks_max_attempts_check' AND conrelid = 'agent_tasks'::regclass) THEN
    ALTER TABLE agent_tasks ADD CONSTRAINT agent_tasks_max_attempts_check CHECK (max_attempts BETWEEN 1 AND 10);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'agent_tasks_lease_pair_check' AND conrelid = 'agent_tasks'::regclass) THEN
    ALTER TABLE agent_tasks ADD CONSTRAINT agent_tasks_lease_pair_check CHECK (
      (lease_owner IS NULL AND lease_expires_at IS NULL)
      OR (lease_owner IS NOT NULL AND lease_expires_at IS NOT NULL)
    );
  END IF;
END;
$orvia$;

CREATE INDEX IF NOT EXISTS agent_tasks_queue_ready_idx
  ON agent_tasks (available_at, created_at)
  WHERE status = 'queued';

CREATE INDEX IF NOT EXISTS agent_tasks_expired_lease_idx
  ON agent_tasks (lease_expires_at)
  WHERE status = 'running' AND lease_expires_at IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS agent_tasks_restaurant_dedupe_idx
  ON agent_tasks (restaurant_id, dedupe_key)
  WHERE dedupe_key IS NOT NULL;

CREATE OR REPLACE FUNCTION orvia_claim_agent_task(
  p_worker_id TEXT,
  p_lease_seconds INTEGER DEFAULT 90
) RETURNS SETOF agent_tasks
LANGUAGE plpgsql
AS $$
DECLARE
  v_task agent_tasks;
BEGIN
  IF p_worker_id IS NULL OR char_length(btrim(p_worker_id)) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'INVALID_WORKER_ID' USING ERRCODE = '22023';
  END IF;
  IF p_lease_seconds IS NULL OR p_lease_seconds NOT BETWEEN 15 AND 600 THEN
    RAISE EXCEPTION 'INVALID_LEASE_SECONDS' USING ERRCODE = '22023';
  END IF;

  -- Recover only expired leased work; synchronous legacy tasks have no lease and are untouched.
  UPDATE agent_tasks
    SET status = CASE WHEN attempt_count >= max_attempts THEN 'failed' ELSE 'queued' END,
        error_code = CASE WHEN attempt_count >= max_attempts THEN 'TASK_LEASE_EXHAUSTED' ELSE error_code END,
        available_at = now(),
        lease_owner = NULL,
        lease_expires_at = NULL,
        finished_at = CASE WHEN attempt_count >= max_attempts THEN now() ELSE NULL END,
        updated_at = now()
    WHERE status = 'running'
      AND lease_expires_at IS NOT NULL
      AND lease_expires_at <= now();

  SELECT * INTO v_task
    FROM agent_tasks
    WHERE status = 'queued'
      AND task_type = 'analysis'
      AND available_at <= now()
      AND attempt_count < max_attempts
    ORDER BY available_at, created_at, id
    LIMIT 1
    FOR UPDATE SKIP LOCKED;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  UPDATE agent_tasks
    SET status = 'running',
        attempt_count = attempt_count + 1,
        lease_owner = p_worker_id,
        lease_expires_at = now() + make_interval(secs => p_lease_seconds),
        started_at = COALESCE(started_at, now()),
        finished_at = NULL,
        updated_at = now()
    WHERE id = v_task.id
    RETURNING * INTO v_task;

  RETURN NEXT v_task;
END;
$$;

CREATE OR REPLACE FUNCTION orvia_complete_agent_task(
  p_task_id UUID,
  p_worker_id TEXT,
  p_result JSONB
) RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  v_updated INTEGER;
BEGIN
  UPDATE agent_tasks
    SET status = 'completed',
        result = COALESCE(p_result, '{}'::jsonb),
        error_code = NULL,
        lease_owner = NULL,
        lease_expires_at = NULL,
        finished_at = now(),
        updated_at = now()
    WHERE id = p_task_id
      AND status = 'running'
      AND lease_owner = p_worker_id
      AND lease_expires_at > now();
  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated = 1;
END;
$$;

CREATE OR REPLACE FUNCTION orvia_fail_agent_task(
  p_task_id UUID,
  p_worker_id TEXT,
  p_error_code TEXT,
  p_retryable BOOLEAN DEFAULT TRUE,
  p_retry_delay_seconds INTEGER DEFAULT 30
) RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_task agent_tasks;
  v_next_status TEXT;
BEGIN
  IF p_retry_delay_seconds IS NULL OR p_retry_delay_seconds NOT BETWEEN 1 AND 3600 THEN
    RAISE EXCEPTION 'INVALID_RETRY_DELAY' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_task
    FROM agent_tasks
    WHERE id = p_task_id
      AND status = 'running'
      AND lease_owner = p_worker_id
      AND lease_expires_at > now()
    FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  v_next_status := CASE
    WHEN p_retryable AND v_task.attempt_count < v_task.max_attempts THEN 'queued'
    ELSE 'failed'
  END;

  UPDATE agent_tasks
    SET status = v_next_status,
        error_code = left(COALESCE(NULLIF(p_error_code, ''), 'TASK_FAILED'), 100),
        available_at = CASE WHEN v_next_status = 'queued'
          THEN now() + make_interval(secs => p_retry_delay_seconds)
          ELSE available_at END,
        lease_owner = NULL,
        lease_expires_at = NULL,
        finished_at = CASE WHEN v_next_status = 'failed' THEN now() ELSE NULL END,
        updated_at = now()
    WHERE id = p_task_id;

  RETURN v_next_status;
END;
$$;

-- The queue has no worker enabled yet. Keep worker entry points private by default;
-- the migration owner can still run them in disposable tests. Grant a dedicated
-- least-privilege worker role explicitly when a reviewed worker is introduced.
REVOKE ALL ON FUNCTION orvia_claim_agent_task(TEXT, INTEGER) FROM PUBLIC;
REVOKE ALL ON FUNCTION orvia_complete_agent_task(UUID, TEXT, JSONB) FROM PUBLIC;
REVOKE ALL ON FUNCTION orvia_fail_agent_task(UUID, TEXT, TEXT, BOOLEAN, INTEGER) FROM PUBLIC;

