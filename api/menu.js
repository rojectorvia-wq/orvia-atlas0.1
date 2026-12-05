import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const createSchema = z.object({
  restaurantId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).default(""),
  priceCop: z.number().int().positive().max(1000000000),
  isActive: z.boolean().default(true)
});
const updateSchema = z.object({
  restaurantId: z.string().uuid(),
  itemId: z.string().uuid(),
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(500).optional(),
  priceCop: z.number().int().positive().max(1000000000).optional(),
  isActive: z.boolean().optional()
}).refine(value => Object.keys(value).some(key => !["restaurantId", "itemId"].includes(key)));

function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
async function member(sql, restaurantId, userId) {
  const rows = await sql`SELECT role FROM restaurant_members
    WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${userId} LIMIT 1`;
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
      if (!await member(sql, restaurantId, user.userId)) return json(res, 403, { error: "No tienes acceso a este restaurante." });
      const items = await sql`SELECT id, name, description, price_cop AS "priceCop",
        is_active AS "isActive", created_at AS "createdAt", updated_at AS "updatedAt"
        FROM menu_items WHERE restaurant_id = ${restaurantId}
        ORDER BY is_active DESC, name ASC LIMIT 500`;
      return json(res, 200, { items });
    }
    if (req.method === "POST") {
      const parsed = createSchema.safeParse(bodyOf(req));
      if (!parsed.success) return json(res, 400, { error: "Revisa el nombre, descripción y precio del producto." });
      const v = parsed.data;
      const access = await member(sql, v.restaurantId, user.userId);
      if (!access) return json(res, 403, { error: "No tienes acceso a este restaurante." });
      if (!["owner", "manager"].includes(access.role)) return json(res, 403, { error: "Solo el propietario o un encargado puede modificar el menú." });
      const itemId = randomUUID();
      const result = await sql.transaction([
        sql`INSERT INTO menu_items (id, restaurant_id, name, description, price_cop, is_active)
          VALUES (${itemId}, ${v.restaurantId}, ${v.name}, ${v.description}, ${v.priceCop}, ${v.isActive})
          RETURNING id, name, description, price_cop AS "priceCop", is_active AS "isActive"`,
        sql`INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
          VALUES (${v.restaurantId}, ${user.userId}, 'menu.item_created',
            ${JSON.stringify({ itemId, name: v.name, priceCop: v.priceCop })}::jsonb)`
      ]);
      return json(res, 201, { item: result[0][0] });
    }
    const parsed = updateSchema.safeParse(bodyOf(req));
    if (!parsed.success) return json(res, 400, { error: "Actualización de menú no válida." });
    const v = parsed.data;
    const access = await member(sql, v.restaurantId, user.userId);
    if (!access) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (!["owner", "manager"].includes(access.role)) return json(res, 403, { error: "Solo el propietario o un encargado puede modificar el menú." });
    const result = await sql.transaction([
      sql`UPDATE menu_items SET
        name = COALESCE(${v.name ?? null}, name),
        description = COALESCE(${v.description ?? null}, description),
        price_cop = COALESCE(${v.priceCop ?? null}, price_cop),
        is_active = COALESCE(${v.isActive ?? null}, is_active),
        updated_at = now()
        WHERE id = ${v.itemId} AND restaurant_id = ${v.restaurantId}
        RETURNING id, name, description, price_cop AS "priceCop", is_active AS "isActive"`,
      sql`INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
        SELECT ${v.restaurantId}, ${user.userId}, 'menu.item_updated',
          ${JSON.stringify({ itemId: v.itemId })}::jsonb
        WHERE EXISTS (SELECT 1 FROM menu_items WHERE id = ${v.itemId} AND restaurant_id = ${v.restaurantId})`
    ]);
    if (!result[0].length) return json(res, 404, { error: "Producto no encontrado." });
    return json(res, 200, { item: result[0][0] });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    return json(res, missingDb ? 503 : 500, {
      error: missingDb ? "La base de datos aún no está conectada." : "No se pudo procesar el menú."
    });
  }
}
