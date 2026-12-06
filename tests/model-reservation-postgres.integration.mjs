import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { createNodePostgresTransactionRunner } from "../api/_lib/node-postgres-transaction-runner.mjs";
import { createPostgresModelReservationRepository } from "../api/_lib/postgres-model-reservation-repository.mjs";
import { createModelReservationService } from "../api/_lib/model-reservation-service.mjs";

const connectionString = process.env.ORVIA_TEST_DATABASE_URL;
if (!connectionString) throw new Error("ORVIA_TEST_DATABASE_URL is required");

const pool = new Pool({
  connectionString,
  max: 4,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 5000
});
const restaurantId = randomUUID();
const budgetId = randomUUID();
const provider = "orvia-ci-test";
const modelId = "reservation-integration-model";
const rateVersion = "ci-v1";

const withTransaction = createNodePostgresTransactionRunner({ pool });
const repository = createPostgresModelReservationRepository({ withTransaction });
const service = createModelReservationService({ repository });

async function readBalances() {
  const result = await pool.query(
    `SELECT limit_microusd, spent_microusd, reserved_microusd
       FROM public.restaurant_model_budgets
      WHERE id = $1 AND restaurant_id = $2`,
    [budgetId, restaurantId]
  );
  assert.equal(result.rowCount, 1);
  return result.rows[0];
}

async function main() {
  await pool.query(
    "INSERT INTO public.restaurants (id, name) VALUES ($1, $2)",
    [restaurantId, "ORVIA reservation integration test"]
  );
  await pool.query(
    `INSERT INTO public.restaurant_model_budgets
       (id, restaurant_id, period_start, period_end, limit_microusd, status)
     VALUES ($1, $2, date_trunc('month', now()), date_trunc('month', now()) + interval '1 month', 1000, 'active')`,
    [budgetId, restaurantId]
  );
  await pool.query(
    `INSERT INTO public.model_rate_cards
       (provider, model_id, version, input_usd_per_million, output_usd_per_million,
        source_url, source_checked_at, effective_from, status)
     VALUES ($1, $2, $3, 1, 1, 'https://example.invalid/orvia-ci', now(), now(), 'draft')`,
    [provider, modelId, rateVersion]
  );

  const reserve = (key, amountMicrousd) => service.reserve({
    restaurantId, budgetId, idempotencyKey: key, provider, modelId,
    rateCardVersion: rateVersion, amountMicrousd
  });

  // Reserve, duplicate idempotency protection, and settlement with real PG transactions.
  const first = await reserve("reserve-settle", 300);
  assert.equal(first.allowed, true);
  const duplicate = await reserve("reserve-settle", 300);
  assert.equal(duplicate.allowed, false);
  assert.equal(duplicate.duplicate, true);
  const settled = await service.settle({
    restaurantId, reservationId: first.reservation.id, actualMicrousd: 450
  });
  assert.equal(settled.settled, true);
  assert.equal(settled.overBudget, false);
  let balances = await readBalances();
  assert.equal(Number(balances.spent_microusd), 450);
  assert.equal(Number(balances.reserved_microusd), 0);

  // Release is only allowed with explicit confirmation that no provider request was sent.
  const releasable = await reserve("reserve-release", 100);
  assert.equal(releasable.allowed, true);
  const released = await service.release({
    restaurantId, reservationId: releasable.reservation.id, confirmedNotSent: true
  });
  assert.equal(released.released, true);

  // Unknown outcomes retain their reservation until an authoritative reconciliation.
  const processedUnknown = await reserve("unknown-processed", 120);
  assert.equal(processedUnknown.allowed, true);
  const markedUnknown = await service.markUnknown({
    restaurantId, reservationId: processedUnknown.reservation.id
  });
  assert.equal(markedUnknown.marked, true);
  balances = await readBalances();
  assert.equal(Number(balances.reserved_microusd), 120);
  const reconciledProcessed = await service.reconcileUnknown({
    restaurantId, reservationId: processedUnknown.reservation.id,
    providerOutcome: "processed", actualMicrousd: 130
  });
  assert.equal(reconciledProcessed.reconciled, true);
  assert.equal(reconciledProcessed.outcome, "processed");

  const notProcessedUnknown = await reserve("unknown-not-processed", 80);
  assert.equal(notProcessedUnknown.allowed, true);
  await service.markUnknown({ restaurantId, reservationId: notProcessedUnknown.reservation.id });
  const reconciledNotProcessed = await service.reconcileUnknown({
    restaurantId, reservationId: notProcessedUnknown.reservation.id,
    providerOutcome: "not_processed"
  });
  assert.equal(reconciledNotProcessed.reconciled, true);
  assert.equal(reconciledNotProcessed.outcome, "not_processed");

  // Two independent pool connections contend for the same remaining budget.
  const concurrent = await Promise.all([
    reserve("parallel-a", 400),
    reserve("parallel-b", 400)
  ]);
  assert.equal(concurrent.filter((item) => item.allowed).length, 1);
  assert.equal(concurrent.filter((item) => !item.allowed && item.reason === "MONTHLY_BUDGET_EXCEEDED").length, 1);
  balances = await readBalances();
  assert.equal(Number(balances.spent_microusd), 580);
  assert.equal(Number(balances.reserved_microusd), 400);

  const count = await pool.query(
    "SELECT count(*)::int AS total FROM public.model_cost_reservations WHERE restaurant_id = $1",
    [restaurantId]
  );
  assert.equal(count.rows[0].total, 6);
  process.stdout.write("PASS: JavaScript PostgreSQL repository reserve/settle/release/unknown/reconcile and concurrent budget lifecycle.\n");
}

try {
  await main();
} finally {
  await pool.query("DELETE FROM public.model_cost_reservations WHERE restaurant_id = $1", [restaurantId]).catch(() => {});
  await pool.query("DELETE FROM public.restaurant_model_budgets WHERE id = $1", [budgetId]).catch(() => {});
  await pool.query("DELETE FROM public.restaurants WHERE id = $1", [restaurantId]).catch(() => {});
  await pool.query("DELETE FROM public.model_rate_cards WHERE provider = $1 AND model_id = $2 AND version = $3", [provider, modelId, rateVersion]).catch(() => {});
  await pool.end();
}
