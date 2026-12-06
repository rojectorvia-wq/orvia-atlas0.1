import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function handler(req, res) {
  if (req.method !== "GET") return methodNotAllowed(res, ["GET"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });

  const restaurantId = String(req.query?.restaurantId || "").trim();
  const taskId = String(req.query?.taskId || "").trim();
  if (!UUID.test(restaurantId) || !UUID.test(taskId)) {
    return json(res, 400, { error: "El restaurante o la tarea no son válidos." });
  }

  try {
    const sql = db();
    const access = await sql`SELECT role FROM restaurant_members
      WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
    if (!access.length) return json(res, 403, { error: "No tienes acceso a este restaurante." });

    // Recheck membership and current role in the same statement that reads the result.
    // This prevents a stale role from the earlier membership check authorizing the read.
    const rows = await sql`SELECT task.id, task.agent_id AS "agentId", task.task_type AS "taskType",
        task.status, task.result, task.error_code AS "errorCode", task.created_at AS "createdAt",
        task.updated_at AS "updatedAt", current_member.role AS "currentRole"
      FROM agent_tasks AS task
      JOIN restaurant_members AS current_member
        ON current_member.restaurant_id = task.restaurant_id
        AND current_member.clerk_user_id = ${user.userId}
      WHERE task.id = ${taskId} AND task.restaurant_id = ${restaurantId}
        AND (current_member.role IN ('owner', 'manager') OR task.requested_by = ${user.userId})
      LIMIT 1`;
    if (!rows.length) return json(res, 404, { error: "No se encontró una tarea disponible para tu cuenta." });

    const task = rows[0];
    // Results generated with elevated operational context must not survive role revocation.
    if (task.currentRole === "staff" && ["luz", "jote"].includes(task.agentId)) {
      return json(res, 403, { error: "Tu rol actual no permite consultar el resultado de este análisis." });
    }

    const answer = task.status === "completed" && typeof task.result?.answer === "string"
      ? task.result.answer.slice(0, 8000) : null;
    return json(res, 200, {
      task: {
        id: task.id,
        agentId: task.agentId,
        taskType: task.taskType,
        status: task.status,
        answer,
        errorCode: task.status === "failed" ? task.errorCode : null,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt
      },
      readOnly: true,
      actionsExecuted: false
    });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    return json(res, missingDb ? 503 : 500, {
      error: missingDb ? "La base de datos aún no está conectada." : "No se pudo consultar el estado de la tarea."
    });
  }
}
