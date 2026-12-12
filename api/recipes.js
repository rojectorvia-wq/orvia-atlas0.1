import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const recipeSchema = z.object({
  restaurantId: z.string().uuid(),
  menuItemId: z.string().uuid(),
  instructions: z.string().trim().max(1000).default(""),
  ingredients: z.array(z.object({
    inventoryItemId: z.string().uuid(),
    quantityPerUnit: z.number().finite().positive().max(1000000)
      .refine(value => Number.isInteger(value * 1000), "Usa máximo tres decimales.")
  })).min(1).max(60)
}).superRefine((value, ctx) => {
  const ids = value.ingredients.map(item => item.inventoryItemId);
  if (new Set(ids).size !== ids.length) {
    ctx.addIssue({ code: "custom", message: "No repitas insumos en una receta.", path: ["ingredients"] });
  }
});

function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

async function membership(sql, restaurantId, userId) {
  const rows = await sql`SELECT role FROM restaurant_members
    WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${userId} LIMIT 1`;
  return rows[0] || null;
}

export default async function handler(req, res) {
  if (!["GET", "PUT"].includes(req.method)) return methodNotAllowed(res, ["GET", "PUT"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });

  try {
    const sql = db();
    if (req.method === "GET") {
      const restaurantId = String(req.query.restaurantId || "");
      if (!z.string().uuid().safeParse(restaurantId).success) {
        return json(res, 400, { error: "Restaurante no válido." });
      }
      if (!await membership(sql, restaurantId, user.userId)) {
        return json(res, 403, { error: "No tienes acceso a este restaurante." });
      }
      const rows = await sql`
        SELECT r.id, r.menu_item_id AS "menuItemId", r.instructions,
          r.is_active AS "isActive",
          COALESCE(jsonb_agg(jsonb_build_object(
            'inventoryItemId', ri.inventory_item_id,
            'name', i.name, 'unit', i.unit,
            'quantityPerUnit', ri.quantity_per_unit
          )) FILTER (WHERE ri.id IS NOT NULL), '[]'::jsonb) AS ingredients
        FROM recipes r
        LEFT JOIN recipe_ingredients ri
          ON ri.restaurant_id = r.restaurant_id AND ri.recipe_id = r.id
        LEFT JOIN inventory_items i
          ON i.restaurant_id = ri.restaurant_id AND i.id = ri.inventory_item_id
        WHERE r.restaurant_id = ${restaurantId}
        GROUP BY r.id
        ORDER BY r.created_at DESC
        LIMIT 500
      `;
      return json(res, 200, { recipes: rows });
    }

    const parsed = recipeSchema.safeParse(bodyOf(req));
    if (!parsed.success) return json(res, 400, { error: "Revisa el producto, los insumos y sus cantidades." });
    const v = parsed.data;
    const access = await membership(sql, v.restaurantId, user.userId);
    if (!access) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (!["owner", "manager"].includes(access.role)) {
      return json(res, 403, { error: "Solo el propietario o un encargado puede configurar recetas." });
    }

    const product = await sql`SELECT id FROM menu_items
      WHERE restaurant_id = ${v.restaurantId} AND id = ${v.menuItemId} AND is_active = TRUE LIMIT 1`;
    if (!product.length) return json(res, 404, { error: "Producto de menú no encontrado o inactivo." });

    const ingredientIds = v.ingredients.map(item => item.inventoryItemId);
    const available = await sql`SELECT id FROM inventory_items
      WHERE restaurant_id = ${v.restaurantId} AND is_active = TRUE
        AND id = ANY(${ingredientIds}::uuid[])`;
    if (available.length !== ingredientIds.length) {
      return json(res, 400, { error: "Uno o más insumos no existen, están inactivos o pertenecen a otro restaurante." });
    }

    const ingredientsJson = JSON.stringify(v.ingredients.map(item => ({
      inventory_item_id: item.inventoryItemId,
      quantity_per_unit: item.quantityPerUnit
    })));
    const rows = await sql`
      WITH recipe AS (
        INSERT INTO recipes (restaurant_id, menu_item_id, instructions, is_active)
        VALUES (${v.restaurantId}, ${v.menuItemId}, ${v.instructions}, TRUE)
        ON CONFLICT (restaurant_id, menu_item_id)
        DO UPDATE SET instructions = EXCLUDED.instructions, is_active = TRUE, updated_at = now()
        RETURNING id
      ), removed AS (
        DELETE FROM recipe_ingredients
        WHERE restaurant_id = ${v.restaurantId}
          AND recipe_id = (SELECT id FROM recipe)
        RETURNING id
      ), added AS (
        INSERT INTO recipe_ingredients (restaurant_id, recipe_id, inventory_item_id, quantity_per_unit)
        SELECT ${v.restaurantId}, recipe.id, ingredient.inventory_item_id, ingredient.quantity_per_unit
        FROM recipe
        CROSS JOIN (SELECT count(*) FROM removed) AS cleanup
        CROSS JOIN jsonb_to_recordset(${ingredientsJson}::jsonb)
          AS ingredient(inventory_item_id UUID, quantity_per_unit NUMERIC)
        RETURNING id
      ), audit AS (
        INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
        SELECT ${v.restaurantId}, ${user.userId}, 'inventory.recipe_saved',
          jsonb_build_object('menuItemId', ${v.menuItemId}, 'ingredientCount', (SELECT count(*) FROM added))
        FROM recipe
        RETURNING id
      )
      SELECT recipe.id, (SELECT count(*) FROM added)::int AS "ingredientCount"
      FROM recipe
    `;
    if (!rows.length) return json(res, 500, { error: "No se pudo guardar la receta." });
    return json(res, 200, { recipe: rows[0] });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    return json(res, missingDb ? 503 : error?.code === "23503" ? 400 : 500, {
      error: missingDb ? "La base de datos aún no está conectada."
        : error?.code === "23503" ? "La receta contiene una referencia de otro restaurante."
        : "No se pudo procesar la receta."
    });
  }
}
