import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const units = ["unidad", "g", "kg", "ml", "l", "porcion"];
const createSchema = z.object({
  restaurantId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  unit: z.enum(units),
  minimumQuantity: z.number().finite().min(0).max(1000000000).default(0),
  unitCostCop: z.number().int().min(0).max(1000000000).default(0),
  openingQuantity: z.number().finite().min(0).max(1000000000).default(0)
});
const updateSchema = z.object({
  restaurantId: z.string().uuid(),
  itemId: z.string().uuid(),
  name: z.string().trim().min(2).max(100).optional(),
  minimumQuantity: z.number().finite().min(0).max(1000000000).optional(),
  unitCostCop: z.number().int().min(0).max(1000000000).optional(),
  isActive: z.boolean().optional()
}).refine(value => Object.keys(value).some(key => !["restaurantId", "itemId"].includes(key)));

function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
async function member(sql, restaurantId, userId) {
  const rows = await sql`SELECT role FROM restaurant_members WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${userId} LIMIT 1`;
  return rows[0] || null;
}
export default async function handler(req, res) {
  if (!["GET", "POST", "PATCH"].includes(req.method)) return methodNotAllowed(res, ["GET", "POST", "PATCH"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });
  try {
    const sql = db();
    if (req.method === "GET") {
      const restaurantId = String(req.query.restaurantId || "");
      if (!z.string().uuid().safeParse(restaurantId).success) return json(res, 400, { error: "Restaurante no válido." });
      const access = await member(sql, restaurantId, user.userId);
      if (!access) return json(res, 403, { error: "No tienes acceso a este restaurante." });
      const canViewCosts = [ "owner", "manager" ].includes(access.role);
      const items = await sql`SELECT id, name, unit, quantity, minimum_quantity AS "minimumQuantity",
        CASE WHEN ${canViewCosts} THEN unit_cost_cop ELSE NULL END AS "unitCostCop", is_active AS "isActive",
        (quantity <= minimum_quantity) AS "lowStock", updated_at AS "updatedAt"
        FROM inventory_items WHERE restaurant_id = ${restaurantId}
        ORDER BY is_active DESC, name ASC LIMIT 500`;
      return json(res, 200, { items });
    }
    if (req.method === "POST") {
      const parsed = createSchema.safeParse(bodyOf(req));
      if (!parsed.success) return json(res, 400, { error: "Revisa el nombre, unidad y cantidades del insumo." });
      const v = parsed.data;
      const access = await member(sql, v.restaurantId, user.userId);
      if (!access) return json(res, 403, { error: "No tienes acceso a este restaurante." });
      if (!["owner", "manager"].includes(access.role)) return json(res, 403, { error: "Solo el propietario o un encargado puede modificar el inventario." });
      const itemId = randomUUID();
      const queries = [sql`INSERT INTO inventory_items
        (id, restaurant_id, name, unit, quantity, minimum_quantity, unit_cost_cop)
        VALUES (${itemId}, ${v.restaurantId}, ${v.name}, ${v.unit}, ${v.openingQuantity}, ${v.minimumQuantity}, ${v.unitCostCop})
        RETURNING id, name, unit, quantity, minimum_quantity AS "minimumQuantity",
          unit_cost_cop AS "unitCostCop", is_active AS "isActive"`];
      if (v.openingQuantity > 0) queries.push(sql`INSERT INTO inventory_movements
        (restaurant_id, inventory_item_id, movement_type, quantity, unit_cost_cop, note, created_by)
        VALUES (${v.restaurantId}, ${itemId}, 'purchase', ${v.openingQuantity}, ${v.unitCostCop}, 'Existencia inicial', ${user.userId})`);
      queries.push(sql`INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
        VALUES (${v.restaurantId}, ${user.userId}, 'inventory.item_created',
          ${JSON.stringify({ itemId, name: v.name, openingQuantity: v.openingQuantity })}::jsonb)`);
      const result = await sql.transaction(queries);
      return json(res, 201, { item: result[0][0] });
    }
    const parsed = updateSchema.safeParse(bodyOf(req));
    if (!parsed.success) return json(res, 400, { error: "Actualización de inventario no válida." });
    const v = parsed.data;
    const access = await member(sql, v.restaurantId, user.userId);
    if (!access) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (!["owner", "manager"].includes(access.role)) return json(res, 403, { error: "Solo el propietario o un encargado puede modificar el inventario." });
    const result = await sql.transaction([
      sql`UPDATE inventory_items SET
        name = COALESCE(${v.name ?? null}, name),
        minimum_quantity = COALESCE(${v.minimumQuantity ?? null}, minimum_quantity),
        unit_cost_cop = COALESCE(${v.unitCostCop ?? null}, unit_cost_cop),
        is_active = COALESCE(${v.isActive ?? null}, is_active), updated_at = now()
        WHERE id = ${v.itemId} AND restaurant_id = ${v.restaurantId}
        RETURNING id, name, unit, quantity, minimum_quantity AS "minimumQuantity",
          unit_cost_cop AS "unitCostCop", is_active AS "isActive"`,
      sql`INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
        SELECT ${v.restaurantId}, ${user.userId}, 'inventory.item_updated',
          ${JSON.stringify({ itemId: v.itemId })}::jsonb
        WHERE EXISTS (SELECT 1 FROM inventory_items WHERE id = ${v.itemId} AND restaurant_id = ${v.restaurantId})`
    ]);
    const updated = result[0];
    if (!updated.length) return json(res, 404, { error: "Insumo no encontrado." });
    return json(res, 200, { item: updated[0] });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    return json(res, missingDb ? 503 : error?.code === "23505" ? 409 : 500, {
      error: missingDb ? "La base de datos aún no está conectada." : error?.code === "23505" ? "Ya existe un insumo con ese nombre." : "No se pudo procesar el inventario."
    });
  }
}
