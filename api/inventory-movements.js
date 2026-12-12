import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const schema = z.object({
  restaurantId: z.string().uuid(),
  itemId: z.string().uuid(),
  movementType: z.enum(["purchase", "consumption", "waste"]),
  quantity: z.number().finite().positive().max(1000000000),
  unitCostCop: z.number().int().min(0).max(1000000000).optional(),
  note: z.string().trim().max(500).default("")
});
function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });
  const parsed = schema.safeParse(bodyOf(req));
  if (!parsed.success) return json(res, 400, { error: "Revisa el tipo y la cantidad del movimiento." });
  const v = parsed.data;
  try {
    const sql = db();
    const access = await sql`SELECT role FROM restaurant_members
      WHERE restaurant_id = ${v.restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
    if (!access.length) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (!["owner", "manager"].includes(access[0].role)) {
      return json(res, 403, { error: "Solo el propietario o un encargado puede registrar movimientos." });
    }
    const delta = v.movementType === "purchase" ? v.quantity : -v.quantity;
    const changed = await sql`
      WITH updated AS (
        UPDATE inventory_items
        SET quantity = quantity + ${delta},
            unit_cost_cop = CASE
              WHEN ${v.movementType} = 'purchase' AND ${v.unitCostCop ?? null}::bigint IS NOT NULL
              THEN ${v.unitCostCop ?? null}::bigint ELSE unit_cost_cop END,
            updated_at = now()
        WHERE id = ${v.itemId} AND restaurant_id = ${v.restaurantId}
          AND is_active = TRUE AND quantity + ${delta} >= 0
        RETURNING id, name, unit, quantity, minimum_quantity AS "minimumQuantity",
          unit_cost_cop AS "unitCostCop"
      ), movement AS (
        INSERT INTO inventory_movements
          (restaurant_id, inventory_item_id, movement_type, quantity, unit_cost_cop, note, created_by)
        SELECT ${v.restaurantId}, id, ${v.movementType}, ${v.quantity},
          ${v.unitCostCop ?? null}, ${v.note}, ${user.userId}
        FROM updated RETURNING id
      ), audit AS (
        INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
        SELECT ${v.restaurantId}, ${user.userId}, 'inventory.movement_recorded',
          ${JSON.stringify({ itemId: v.itemId, movementType: v.movementType, quantity: v.quantity })}::jsonb
        FROM updated RETURNING id
      )
      SELECT updated.*, (updated.quantity <= updated."minimumQuantity") AS "lowStock"
      FROM updated
    `;
    if (!changed.length) {
      const exists = await sql`SELECT quantity, is_active FROM inventory_items
        WHERE id = ${v.itemId} AND restaurant_id = ${v.restaurantId} LIMIT 1`;
      if (!exists.length || !exists[0].is_active) return json(res, 404, { error: "Insumo no encontrado o inactivo." });
      return json(res, 409, { error: "El movimiento dejaría el inventario en negativo. Revisa la cantidad disponible." });
    }
    return json(res, 201, { item: changed[0] });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    return json(res, missingDb ? 503 : 500, {
      error: missingDb ? "La base de datos aún no está conectada." : "No se pudo registrar el movimiento."
    });
  }
}
