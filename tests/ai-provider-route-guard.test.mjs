import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const routes = [
  { path: new URL("../api/agents.js", import.meta.url), invocation: "await generateAgentReply(" },
  { path: new URL("../api/orchestrate.js", import.meta.url), invocation: "await askModel(" }
];

for (const route of routes) {
  test(`${route.path.pathname.split("/").pop()} blocks billable model calls until durable reservations are connected`, async () => {
    const source = await readFile(route.path, "utf8");
    const handlerStart = source.indexOf("export default async function handler");
    assert.notEqual(handlerStart, -1, "route handler must exist");

    const handler = source.slice(handlerStart);
    const guard = handler.indexOf('code: "AI_COST_RESERVATION_NOT_CONNECTED"');
    const denial = handler.lastIndexOf("return json(res, 503", guard);
    const providerInvocation = handler.indexOf(route.invocation);
    const gatewayAuth = Math.min(
      ...["await gatewayAuth(", "await gatewayToken("]
        .map(marker => {
          const position = handler.indexOf(marker);
          return position < 0 ? Number.POSITIVE_INFINITY : position;
        })
    );

    assert.notEqual(guard, -1, "durable-reservation guard must remain present");
    assert.ok(denial >= 0 && denial < guard, "guard must return a service-unavailable response");
    assert.ok(providerInvocation > guard, "provider invocation must remain after the fail-closed return");
    assert.ok(gatewayAuth > guard, "provider credentials must not be resolved before the guard");
  });
}
