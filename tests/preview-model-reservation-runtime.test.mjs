import test from "node:test";
import assert from "node:assert/strict";
import { withPreviewModelReservationService } from "../api/_lib/preview-model-reservation-runtime.mjs";

const connectionString = "postgresql://preview_user:preview_password@localhost:5432/orvia_preview";

function createPoolHarness({ connectError } = {}) {
  const calls = [];
  const client = {
    async query(statement, params = []) {
      calls.push({ statement, params });
      if (statement === "BEGIN" || statement === "COMMIT" || statement === "ROLLBACK") {
        return { rows: [] };
      }
      if (statement.includes("FROM public.restaurant_model_budgets")) {
        return { rows: [{
          id: "budget-1", restaurant_id: "restaurant-1",
          limit_microusd: "1000", spent_microusd: "100",
          reserved_microusd: "100", status: "active"
        }] };
      }
      if (statement.includes("FROM public.model_cost_reservations")) return { rows: [] };
      if (statement.includes("INSERT INTO public.model_cost_reservations")) {
        return { rows: [{
          id: "reservation-1", restaurant_id: "restaurant-1",
          budget_id: "budget-1", status: "reserved", reserved_microusd: "200"
        }] };
      }
      if (statement.includes("UPDATE public.restaurant_model_budgets")) {
        return { rows: [], rowCount: 1 };
      }
      throw new Error("Unexpected query in runtime harness");
    },
    release(error) {
      calls.push(error ? "release:discard" : "release");
    }
  };
  class FakePool {
    constructor(options) {
      calls.push({ poolOptions: options });
    }
    async connect() {
      calls.push("connect");
      if (connectError) throw connectError;
      return client;
    }
    async end() {
      calls.push("end");
    }
  }
  return { FakePool, calls };
}

test("Preview runtime rejects production before creating a pool", async () => {
  const { FakePool, calls } = createPoolHarness();
  await assert.rejects(
    withPreviewModelReservationService({
      connectionString,
      deploymentEnvironment: "production",
      work: async () => "not reached",
      PoolClass: FakePool
    }),
    /MODEL_RESERVATION_RUNTIME_PREVIEW_ONLY/
  );
  assert.deepEqual(calls, []);
});

test("Preview runtime rejects a missing or non-PostgreSQL connection string", async () => {
  const { FakePool, calls } = createPoolHarness();
  await assert.rejects(
    withPreviewModelReservationService({
      connectionString: "",
      deploymentEnvironment: "preview",
      work: async () => "not reached",
      PoolClass: FakePool
    }),
    /ORVIA_PREVIEW_DATABASE_URL/
  );
  await assert.rejects(
    withPreviewModelReservationService({
      connectionString: "https://example.invalid",
      deploymentEnvironment: "preview",
      work: async () => "not reached",
      PoolClass: FakePool
    }),
    /must be PostgreSQL/
  );
  assert.deepEqual(calls, []);
});

test("Preview runtime supplies the durable service and closes its pool", async () => {
  const { FakePool, calls } = createPoolHarness();
  const result = await withPreviewModelReservationService({
    connectionString,
    deploymentEnvironment: "preview",
    PoolClass: FakePool,
    work: async service => {
      assert.equal(typeof service.reserve, "function");
      assert.equal(typeof service.settle, "function");
      assert.equal(typeof service.release, "function");
      assert.equal(typeof service.markUnknown, "function");
      assert.equal(typeof service.reconcileUnknown, "function");
      return "service-ready";
    }
  });

  assert.equal(result, "service-ready");
  assert.deepEqual(calls, [{
    poolOptions: {
      connectionString,
      max: 1,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 1000
    }
  }, "end"]);
});

test("Preview runtime closes its pool when the operation fails", async () => {
  const { FakePool, calls } = createPoolHarness();
  await assert.rejects(
    withPreviewModelReservationService({
      connectionString,
      deploymentEnvironment: "preview",
      PoolClass: FakePool,
      work: async () => {
        throw new Error("operation failed");
      }
    }),
    /operation failed/
  );
  assert.equal(calls.at(-1), "end");
});

test("Preview runtime executes a reservation in one transaction and closes the pool", async () => {
  const { FakePool, calls } = createPoolHarness();
  const result = await withPreviewModelReservationService({
    connectionString,
    deploymentEnvironment: "preview",
    PoolClass: FakePool,
    work: service => service.reserve({
      restaurantId: "restaurant-1",
      budgetId: "budget-1",
      idempotencyKey: "runtime-test-request",
      provider: "test-provider",
      modelId: "test-model",
      rateCardVersion: "test-rates-v1",
      amountMicrousd: 200
    })
  });

  assert.equal(result.allowed, true);
  assert.equal(result.reservation.id, "reservation-1");
  assert.deepEqual(calls[0], {
    poolOptions: {
      connectionString,
      max: 1,
      connectionTimeoutMillis: 5000,
      idleTimeoutMillis: 1000
    }
  });
  assert.deepEqual(calls.slice(1).map(call => typeof call === "string" ? call : call.statement), [
    "connect",
    "BEGIN",
    calls[2].statement,
    calls[3].statement,
    calls[4].statement,
    calls[5].statement,
    calls[6].statement,
    "COMMIT",
    "release",
    "end"
  ]);
  assert.match(calls[2].statement, /^BEGIN$/);
  assert.match(calls[3].statement, /FOR UPDATE/);
  assert.match(calls[4].statement, /idempotency_key = \\$3/);
  assert.match(calls[5].statement, /INSERT INTO public.model_cost_reservations/);
  assert.match(calls[6].statement, /UPDATE public.restaurant_model_budgets/);
});
