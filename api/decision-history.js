import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const AGENT_IDS = ["lucy","luz","jote","kike","xel","nani","memo","jhoa","dari","vera","max"];
const schema = z.object({
  restaurantId: z.string().uuid(),
  title: z.string().trim().min(3).max(180),
  agentId: z.enum(AGENT_IDS),
  decision: z.enum(["accepted","rejected","result_recorded"]),
  note: z.string().trim().max(1000).optional().default(""),
  sourceEventId: z.string().uuid().optional()
});

function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}

export default async function handler(req, res) {
  if (!["GET","POST"].includes(req.method)) return methodNotAllowed(res, ["GET","POST"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });

  try {
    const sql = db();
    const source = req.method === "GET" ? req.query : bodyOf(req);
    const restaurantId = String(source.restaurantId || "");
    if (!z.string().uuid().safeParse(restaurantId).success) return json(res, 400, { error: "Restaurante no válido." });
    const access = await sql`SELECT role FROM restaurant_members
      WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
    if (!access.length) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (!["owner","manager"].includes(access[0].role)) {
      return json(res, 403, { error: "El historial de decisiones está reservado al propietario o encargado." });
    }

    if (req.method === "GET") {
      const entries = await sql`SELECT id, event_type AS "eventType", detail,
          created_at AS "createdAt"
        FROM activity_log
        WHERE restaurant_id = ${restaurantId}
          AND event_type IN ('recommendation.generated','decision.accepted','decision.rejected','decision.result_recorded')
        ORDER BY created_at DESC LIMIT 100`;
      return json(res, 200, { entries });
    }

    const parsed = schema.safeParse({
      restaurantId,
      title: source.title,
      agentId: String(source.agentId || "").toLowerCase(),
      decision: source.decision,
      note: source.note,
      sourceEventId: source.sourceEventId || undefined
    });
    if (!parsed.success) return json(res, 400, { error: "Revisa el agente, la recomendación y la decisión seleccionada." });
    const input = parsed.data;
    if (input.decision === "result_recorded" && !input.note) {
      return json(res, 400, { error: "Describe el resultado observado antes de registrarlo." });
    }
    if (input.sourceEventId) {
      const sourceEvent = await sql`SELECT id FROM activity_log
        WHERE id = ${input.sourceEventId} AND restaurant_id = ${restaurantId}
          AND event_type = 'recommendation.generated' LIMIT 1`;
      if (!sourceEvent.length) return json(res, 404, { error: "La recomendación de origen no existe en este restaurante." });
    }
    const eventType = input.decision === "accepted" ? "decision.accepted"
      : input.decision === "rejected" ? "decision.rejected" : "decision.result_recorded";
    const detail = {
      title: input.title,
      agentId: input.agentId,
      note: input.note,
      sourceEventId: input.sourceEventId || null,
      executionStatus: "not_executed_by_orvia"
    };
    const inserted = await sql`INSERT INTO activity_log
      (restaurant_id, actor_user_id, event_type, detail)
      VALUES (${restaurantId}, ${user.userId}, ${eventType}, ${JSON.stringify(detail)}::jsonb)
      RETURNING id, event_type AS "eventType", detail, created_at AS "createdAt"`;
    return json(res, 201, { entry: inserted[0] || { eventType, detail }, executionStarted: false });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    return json(res, missingDb ? 503 : 500, {
      error: missingDb ? "La base de datos aún no está conectada." : "No se pudo consultar o registrar el historial de decisiones."
    });
  }
}
