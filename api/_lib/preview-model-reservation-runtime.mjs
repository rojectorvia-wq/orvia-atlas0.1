import { Pool } from "@neondatabase/serverless";
import { createNodePostgresTransactionRunner } from "./node-postgres-transaction-runner.mjs";
import { createPostgresModelReservationRepository } from "./postgres-model-reservation-repository.mjs";
import { createModelReservationService } from "./model-reservation-service.mjs";

function validatePreviewConnectionString(value) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new TypeError("ORVIA_PREVIEW_DATABASE_URL is required");
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new TypeError("Preview database connection string is invalid");
  }
  if (!["postgres:", "postgresql:"].includes(parsed.protocol) || !parsed.hostname) {
    throw new TypeError("Preview database connection string must be PostgreSQL");
  }
}

/**
 * Runs one bounded operation with the durable model-reservation service.
 *
 * Deliberately Preview-only: this adapter refuses production and never reads
 * environment variables itself. The route must pass the isolated Preview URL
 * explicitly. The pool is scoped to this invocation and always closed.
 */
export async function withPreviewModelReservationService({
  connectionString,
  deploymentEnvironment,
  work,
  PoolClass = Pool
}) {
  if (deploymentEnvironment !== "preview") {
    throw new Error("MODEL_RESERVATION_RUNTIME_PREVIEW_ONLY");
  }
  validatePreviewConnectionString(connectionString);
  if (typeof work !== "function") {
    throw new TypeError("work must be a function");
  }
  if (typeof PoolClass !== "function") {
    throw new TypeError("PoolClass must be a constructor");
  }

  const pool = new PoolClass({
    connectionString,
    max: 1,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 1000
  });

  try {
    const withTransaction = createNodePostgresTransactionRunner({ pool });
    const repository = createPostgresModelReservationRepository({ withTransaction });
    const reservationService = createModelReservationService({ repository });
    return await work(reservationService);
  } finally {
    await pool.end();
  }
}
