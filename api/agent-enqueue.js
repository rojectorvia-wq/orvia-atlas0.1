import { createHash } from "node:crypto";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";
import { ORVIA_AGENTS } from "./_lib/orvia-core.mjs";

const MAX_MESSAGE_LENGTH = 1600;
const RATE_LIMIT = 5;
const RATE_WINDOW_MINUTES = 10;
const RESTAURANT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const IDEMPOTENCY_KEY = /^[A-Za-z0-9._:-]{16,100}$/;

function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });

  const body = bodyOf(req);
  const restaurantId = String(body.restaurantId || "").trim();
  const agentId = String(body.agentId || "").toLowerCase();
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const idempotencyKey = String(body.idempotencyKey || "").trim();

  if (!RESTAURANT_ID.test(restaurantId)) return json(res, 400, { error: "Selecciona un restaurante válido." });
  if (!Object.hasOwn(ORVIA_AGENTS, agentId)) return json(res, 400, { error: "Selecciona uno de los once agentes de ORVIA." });
  if (!message || message.length > MAX_MESSAGE_LENGTH) return json(res, 400, { error: `Escribe una consulta de 1 a ${MAX_MESSAGE_LENGTH} caracteres.` });
  if (!IDEMPOTENCY_KEY.test(idempotencyKey)) return json(res, 400, { error: "La solicitud necesita una clave de idempotencia válida." });

  try {
    const sql = db();
    const access = await sql`SELECT role FROM restaurant_members
      WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
    if (!access.length) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (["luz", "jote"].includes(agentId) && !["owner", "manager"].includes(access[0].role)) {
      const label = agentId === "luz" ? "financiero" : "de inventario";
      return json(res, 403, { code: "AGENT_ROLE_FORBIDDEN", error: `El agente ${label} está disponible solo para el propietario o un encargado.` });
    }

    // Primero se resuelven los reintentos: una tarea ya registrada no consume otra cuota.
    const dedupeKey = digest(`${user.userId}:analysis:${idempotencyKey}`);
    const requestFingerprint = digest(`${agentId}\\n${message}`);
    const findExisting = () => sql`SELECT task.id, task.status, task.agent_id AS "agentId",
        task.input->>'requestFingerprint' AS "requestFingerprint"
      FROM agent_tasks AS task
      JOIN restaurant_members AS current_member
        ON current_member.restaurant_id = task.restaurant_id
        AND current_member.clerk_user_id = ${user.userId}
      WHERE task.restaurant_id = ${restaurantId} AND task.dedupe_key = ${dedupeKey}
        AND (${agentId !== "luz" && agentId !== "jote"}
          OR current_member.role IN ('owner', 'manager'))
      LIMIT 1`;
    const prior = await findExisting();
    if (prior.length) {
      if (prior[0].agentId !== agentId || prior[0].requestFingerprint !== requestFingerprint) {
        return json(res, 409, { error: "La clave de solicitud ya fue utilizada con otra consulta." });
      }
      return json(res, 202, { taskId: prior[0].id, status: prior[0].status, deduplicated: true, actionsExecuted: false });
    }

    const recent = await sql`SELECT count(*)::int AS total FROM agent_tasks
      WHERE restaurant_id = ${restaurantId} AND requested_by = ${user.userId}
      AND created_at > now() - (${RATE_WINDOW_MINUTES} * interval '1 minute')`;
    if ((recent[0]?.total || 0) >= RATE_LIMIT) {
      return json(res, 429, { code: "AGENT_RATE_LIMIT", error: "Alcanzaste el límite temporal de consultas. Espera unos minutos." });
    }

    const input = { message, requestedRole: access[0].role, requestFingerprint };
    const inserted = await sql`INSERT INTO agent_tasks
      (restaurant_id, agent_id, requested_by, task_type, input, status, dedupe_key, max_attempts)
      SELECT ${restaurantId}, ${agentId}, ${user.userId}, 'analysis',
        ${JSON.stringify(input)}::jsonb, 'queued', ${dedupeKey}, 3
      FROM restaurant_members AS current_member
      WHERE current_member.restaurant_id = ${restaurantId}
        AND current_member.clerk_user_id = ${user.userId}
        AND (${agentId !== "luz" && agentId !== "jote"}
          OR current_member.role IN ('owner', 'manager'))
      ON CONFLICT (restaurant_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO NOTHING
      RETURNING id, status`;
    if (inserted.length) {
      return json(res, 202, { taskId: inserted[0].id, status: "queued", deduplicated: false, actionsExecuted: false });
    }

    const existing = await findExisting();
    if (!existing.length) {
      const currentAccess = await sql`SELECT role FROM restaurant_members
        WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
      if (!currentAccess.length) return json(res, 403, { error: "Ya no tienes acceso a este restaurante." });
      if (["luz", "jote"].includes(agentId) && !["owner", "manager"].includes(currentAccess[0].role)) {
        return json(res, 403, { code: "AGENT_ROLE_FORBIDDEN", error: "Tu rol actual no permite solicitar este análisis." });
      }
      return json(res, 429, { code: "AGENT_RATE_LIMIT", error: "No se pudo registrar otra consulta dentro del límite temporal." });
    }
    if (existing[0].agentId !== agentId || existing[0].requestFingerprint !== requestFingerprint) {
      return json(res, 409, { error: "La clave de solicitud ya fue utilizada con otra consulta." });
    }
    return json(res, 202, { taskId: existing[0].id, status: existing[0].status, deduplicated: true, actionsExecuted: false });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    return json(res, missingDb ? 503 : 500, {
      error: missingDb ? "La base de datos aún no está conectada." : "No se pudo registrar la consulta en la cola."
    });
  }
}
