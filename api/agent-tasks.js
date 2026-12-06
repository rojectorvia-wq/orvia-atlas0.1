import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });
  const restaurantId = String(req.query?.restaurantId || "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(restaurantId)) {
    return json(res, 400, { error: "Selecciona un restaurante válido." });
  }
  try {
    const sql = db();
    const access = await sql`SELECT role FROM restaurant_members
      WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
    if (!access.length) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (!["owner","manager"].includes(access[0].role)) {
      return json(res, 403, { error: "El seguimiento de tareas está reservado al propietario o encargado." });
    }
    const [tasks, counts] = await Promise.all([
      sql`SELECT t.id, t.agent_id AS "agentId", r.display_name AS "agentName",
          t.task_type AS "taskType", t.status, t.input->>'message' AS message,
          t.result->>'answer' AS answer, t.error_code AS "errorCode",
          t.created_at AS "createdAt", t.updated_at AS "updatedAt"
        FROM agent_tasks t
        LEFT JOIN agent_registry r ON r.id = t.agent_id
        WHERE t.restaurant_id = ${restaurantId}
        ORDER BY t.created_at DESC LIMIT 50`,
      sql`SELECT status, COUNT(*)::integer AS total
        FROM agent_tasks WHERE restaurant_id = ${restaurantId}
        GROUP BY status`
    ]);
    const summary = { queued: 0, running: 0, waiting_approval: 0, completed: 0, failed: 0, cancelled: 0 };
    for (const row of counts) if (Object.hasOwn(summary, row.status)) summary[row.status] = row.total;
    return json(res, 200, { tasks, summary, limit: 50, readOnly: true });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    return json(res, missingDb ? 503 : 500, {
      error: missingDb ? "La base de datos aún no está conectada." : "No se pudo consultar el seguimiento de tareas."
    });
  }
}
