-- Queue lifecycle checks on disposable PostgreSQL only.
BEGIN;

INSERT INTO restaurants (id, name) VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'ORVIA Cola A'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'ORVIA Cola B');
INSERT INTO restaurant_members (restaurant_id, clerk_user_id, role) VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'queue-owner-a', 'owner'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'queue-owner-b', 'owner');
INSERT INTO agent_tasks (id, restaurant_id, agent_id, requested_by, task_type, input, status, dedupe_key)
VALUES
 ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'jote', 'queue-owner-a', 'inventory_mutation', '{"message":"no debe ejecutarse"}', 'queued', 'queue-non-analysis'),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'jote', 'queue-owner-a', 'analysis', '{"message":"cola de prueba"}', 'queued', 'queue-test-a');

DO $$
DECLARE
  v_claim agent_tasks;
  v_status TEXT;
  v_ok BOOLEAN;
BEGIN
  -- Queue worker entry points must not be executable by PUBLIC.
  IF EXISTS (
    SELECT 1
    FROM pg_proc p
    CROSS JOIN LATERAL aclexplode(COALESCE(p.proacl, acldefault('f', p.proowner))) a
    WHERE p.oid IN (
      'orvia_claim_agent_task(text,integer)'::regprocedure,
      'orvia_complete_agent_task(uuid,text,jsonb)'::regprocedure,
      'orvia_fail_agent_task(uuid,text,text,boolean,integer)'::regprocedure
    )
      AND a.grantee = 0
      AND a.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'PUBLIC_CAN_EXECUTE_AGENT_QUEUE_FUNCTION';
  END IF;

  -- A task cannot be claimed twice through the same ready queue.
  SELECT * INTO v_claim FROM orvia_claim_agent_task('worker-a', 30);
  IF v_claim.id IS DISTINCT FROM 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid OR v_claim.attempt_count <> 1 THEN
    RAISE EXCEPTION 'QUEUE_CLAIM_FAILED';
  END IF;
  IF (SELECT status FROM agent_tasks WHERE id = '11111111-1111-4111-8111-111111111111') <> 'queued' THEN
    RAISE EXCEPTION 'NON_ANALYSIS_TASK_WAS_CLAIMED';
  END IF;
  IF orvia_complete_agent_task(v_claim.id, 'worker-b', '{"answer":"no autorizado"}') THEN
    RAISE EXCEPTION 'WRONG_WORKER_COMPLETED_TASK';
  END IF;

  v_status := orvia_fail_agent_task(v_claim.id, 'worker-a', 'TEMPORARY_PROVIDER_ERROR', TRUE, 1);
  IF v_status <> 'queued' THEN RAISE EXCEPTION 'RETRY_TRANSITION_FAILED'; END IF;

  UPDATE agent_tasks SET available_at = now() - interval '1 second'
    WHERE id = v_claim.id;
  SELECT * INTO v_claim FROM orvia_claim_agent_task('worker-b', 30);
  IF v_claim.id IS DISTINCT FROM 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid OR v_claim.attempt_count <> 2 THEN
    RAISE EXCEPTION 'RECLAIM_FAILED';
  END IF;

  -- An expired lease holder cannot complete or fail work after its lease ends.
  UPDATE agent_tasks SET lease_expires_at = now() - interval '1 second'
    WHERE id = v_claim.id;
  IF orvia_complete_agent_task(v_claim.id, 'worker-b', '{"answer":"tarde"}') THEN
    RAISE EXCEPTION 'EXPIRED_WORKER_COMPLETED_TASK';
  END IF;
  v_status := orvia_fail_agent_task(v_claim.id, 'worker-b', 'LATE_FAILURE', TRUE, 1);
  IF v_status IS NOT NULL THEN RAISE EXCEPTION 'EXPIRED_WORKER_FAILED_TASK'; END IF;

  -- A fresh worker recovers the expired lease and may complete the task.
  SELECT * INTO v_claim FROM orvia_claim_agent_task('worker-c', 30);
  IF v_claim.id IS DISTINCT FROM 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'::uuid OR v_claim.attempt_count <> 3 THEN
    RAISE EXCEPTION 'EXPIRED_LEASE_RECOVERY_FAILED';
  END IF;
  v_ok := orvia_complete_agent_task(v_claim.id, 'worker-c', '{"answer":"finalizado"}');
  IF NOT v_ok THEN RAISE EXCEPTION 'VALID_WORKER_COMPLETION_FAILED'; END IF;
  IF (SELECT status FROM agent_tasks WHERE id = v_claim.id) <> 'completed' THEN
    RAISE EXCEPTION 'TASK_NOT_COMPLETED';
  END IF;

  -- An expired lease exhausts a one-attempt task instead of retrying forever.
  INSERT INTO agent_tasks (restaurant_id, agent_id, requested_by, task_type, status, max_attempts, dedupe_key)
  VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'jote', 'queue-owner-a', 'analysis', 'queued', 1, 'queue-expired-test');
  SELECT * INTO v_claim FROM orvia_claim_agent_task('worker-expiry', 30);
  IF v_claim.dedupe_key <> 'queue-expired-test' THEN RAISE EXCEPTION 'EXPIRY_TASK_NOT_CLAIMED'; END IF;
  UPDATE agent_tasks SET lease_expires_at = now() - interval '1 second' WHERE id = v_claim.id;
  PERFORM * FROM orvia_claim_agent_task('worker-recovery', 30);
  IF (SELECT status FROM agent_tasks WHERE id = v_claim.id) <> 'failed'
     OR (SELECT error_code FROM agent_tasks WHERE id = v_claim.id) <> 'TASK_LEASE_EXHAUSTED' THEN
    RAISE EXCEPTION 'EXPIRED_LEASE_NOT_EXHAUSTED';
  END IF;

  -- A duplicate key in the same tenant is rejected, while another tenant may reuse it.
  BEGIN
    INSERT INTO agent_tasks (restaurant_id, agent_id, requested_by, task_type, status, dedupe_key)
    VALUES ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'jote', 'queue-owner-a', 'analysis', 'queued', 'queue-test-a');
    RAISE EXCEPTION 'SAME_TENANT_DEDUPE_NOT_ENFORCED';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  INSERT INTO agent_tasks (restaurant_id, agent_id, requested_by, task_type, status, dedupe_key)
  VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'jote', 'queue-owner-b', 'analysis', 'queued', 'queue-test-a');
END;
$$;

ROLLBACK;
