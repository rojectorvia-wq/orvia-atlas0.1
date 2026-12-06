import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const createSchema = z.object({
  restaurantId: z.string().uuid(),
  customer: z.string().trim().min(1).max(100),
  items: z.string().trim().min(1).max(500),
  amount: z.number().int().positive().max(1000000000),
  status: z.enum(["Nuevo","Preparando","Listo","Entregado"]).default("Nuevo")
});
const structuredCreateSchema = z.object({
  restaurantId: z.string().uuid(),
  customer: z.string().trim().min(1).max(100).default("Cliente mostrador"),
  idempotencyKey: z.string().trim().min(8).max(120),
  lines: z.array(z.object({
    menuItemId: z.string().uuid(),
    quantity: z.number().positive().max(1000)
      .refine(value => Number.isInteger(value * 1000), "Usa máximo tres decimales.")
  })).min(1).max(40),
  status: z.enum(["Nuevo","Preparando","Listo","Entregado"]).default("Nuevo")
});
function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

const updateSchema = z.object({
  restaurantId: z.string().uuid(),
  orderId: z.string().uuid(),
  status: z.enum(["Nuevo","Preparando","Listo","Entregado"])
});

async function member(sql, restaurantId, userId) {
  const rows = await sql`SELECT role FROM restaurant_members WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${userId} LIMIT 1`;
  return rows[0] || null;
}

async function replayStructuredOrder(sql, restaurantId, idempotencyKey, customer, requestedLines) {
  const existing = await sql`SELECT id, customer, items, amount_cop AS amount, status, created_at
    FROM orders WHERE restaurant_id = ${restaurantId} AND idempotency_key = ${idempotencyKey} LIMIT 1`;
  if (!existing.length) return null;
  const stored = await sql`SELECT menu_item_id AS "menuItemId", quantity
    FROM order_lines WHERE restaurant_id = ${restaurantId} AND order_id = ${existing[0].id}`;
  const normalize = rows => rows.map(line => ({
    menuItemId: line.menuItemId,
    quantity: Number(line.quantity)
  })).sort((a,b) => a.menuItemId.localeCompare(b.menuItemId) || a.quantity-b.quantity);
  const sameLines = JSON.stringify(normalize(stored)) === JSON.stringify(normalize(requestedLines));
  if (!sameLines || existing[0].customer !== customer) {
    return { conflict: true };
  }
  return { order: existing[0] };
}

export default async function handler(req, res) {
  if (!["GET", "POST", "PATCH"].includes(req.method)) {
    return methodNotAllowed(res, ["GET","POST","PATCH"]);
  }

  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });

  try {
    const sql = db();

    if (req.method === "GET") {
      const restaurantId = String(req.query.restaurantId || "");
      if (!z.string().uuid().safeParse(restaurantId).success) return json(res, 400, { error: "Restaurante no válido." });
      if (!await member(sql, restaurantId, user.userId)) return json(res, 403, { error: "No tienes acceso a este restaurante." });
      const rows = await sql`SELECT id, customer, items, amount_cop AS amount, status,
        payment_status AS "paymentStatus", created_at
        FROM orders WHERE restaurant_id = ${restaurantId}
        ORDER BY created_at DESC LIMIT 200`;
      return json(res, 200, { orders: rows });
    }

    if (req.method === "POST") {
      const body = bodyOf(req);
      if (Array.isArray(body.lines)) {
        const parsed = structuredCreateSchema.safeParse(body);
        if (!parsed.success) return json(res, 400, { error: "Revisa los productos y cantidades del pedido." });
        const v = parsed.data;
        if (!await member(sql, v.restaurantId, user.userId)) return json(res, 403, { error: "No tienes acceso a este restaurante." });

        const replay = await replayStructuredOrder(sql, v.restaurantId, v.idempotencyKey, v.customer, v.lines);
        if (replay?.conflict) return json(res, 409, { error: "La clave del pedido ya se usó con otros productos o cliente." });
        if (replay?.order) return json(res, 200, { order: replay.order, replayed: true });

        const menu = await sql`SELECT id, name, price_cop FROM menu_items
          WHERE restaurant_id = ${v.restaurantId} AND is_active = TRUE`;
        const byId = new Map(menu.map(item => [item.id, item]));
        const pricedLines = [];
        let amount = 0;
        for (const line of v.lines) {
          const item = byId.get(line.menuItemId);
          if (!item) return json(res, 400, { error: "Uno de los productos no existe o no está disponible." });
          const lineTotal = Number(item.price_cop) * line.quantity;
          if (!Number.isSafeInteger(lineTotal) || lineTotal <= 0) return json(res, 400, { error: "La cantidad produce un importe no válido." });
          amount += lineTotal;
          if (!Number.isSafeInteger(amount) || amount > 1000000000) return json(res, 400, { error: "El total del pedido supera el límite permitido." });
          pricedLines.push({ ...line, name: item.name, unitPrice: Number(item.price_cop), lineTotal });
        }

        const orderId = randomUUID();
        const itemSummary = pricedLines.map(line => `${line.quantity} x ${line.name}`).join(", ").slice(0, 500);
        const statements = [
          sql`INSERT INTO orders
            (id, restaurant_id, customer, items, amount_cop, status, created_by, idempotency_key)
            VALUES (${orderId}, ${v.restaurantId}, ${v.customer}, ${itemSummary},
              ${amount}, ${v.status}, ${user.userId}, ${v.idempotencyKey})
            RETURNING id, customer, items, amount_cop AS amount, status, created_at`,
          ...pricedLines.map(line => sql`INSERT INTO order_lines
            (restaurant_id, order_id, menu_item_id, item_name_snapshot, quantity, unit_price_cop, line_total_cop)
            VALUES (${v.restaurantId}, ${orderId}, ${line.menuItemId}, ${line.name},
              ${line.quantity}, ${line.unitPrice}, ${line.lineTotal})`),
          sql`INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
            VALUES (${v.restaurantId}, ${user.userId}, 'order.created',
              ${JSON.stringify({ orderId, amountCop: amount, lineCount: pricedLines.length })}::jsonb)`
        ];
        try {
          const result = await sql.transaction(statements);
          return json(res, 201, { order: result[0][0], replayed: false });
        } catch (error) {
          if (error?.code === "23505") {
            const racedReplay = await replayStructuredOrder(sql, v.restaurantId, v.idempotencyKey, v.customer, v.lines);
            if (racedReplay?.order) return json(res, 200, { order: racedReplay.order, replayed: true });
            if (racedReplay?.conflict) return json(res, 409, { error: "La clave del pedido ya se usó con otros productos o cliente." });
          }
          throw error;
        }
      }

      const parsed = createSchema.safeParse(body);
      if (!parsed.success) return json(res, 400, { error: "Revisa los datos del pedido." });
      const v = parsed.data;
      if (!await member(sql, v.restaurantId, user.userId)) return json(res, 403, { error: "No tienes acceso a este restaurante." });

      const orderId = randomUUID();
      const [orders] = await sql.transaction([
        sql`INSERT INTO orders (id, restaurant_id, customer, items, amount_cop, status, created_by)
          VALUES (${orderId}, ${v.restaurantId}, ${v.customer}, ${v.items}, ${v.amount}, ${v.status}, ${user.userId})
          RETURNING id, customer, items, amount_cop AS amount, status, created_at`,
        sql`INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
          VALUES (${v.restaurantId}, ${user.userId}, 'order.created', ${JSON.stringify({orderId})}::jsonb)`
      ]);
      return json(res, 201, { order: orders[0] });
    }

    const parsed = updateSchema.safeParse(bodyOf(req));
    if (!parsed.success) return json(res, 400, { error: "Actualización no válida." });
    const v = parsed.data;
    if (!await member(sql, v.restaurantId, user.userId)) return json(res, 403, { error: "No tienes acceso a este restaurante." });

    const updated = await sql`
      WITH changed AS (
        UPDATE orders
        SET status = ${v.status}, updated_at = now()
        WHERE id = ${v.orderId} AND restaurant_id = ${v.restaurantId}
        RETURNING id, status
      ), logged AS (
        INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
        SELECT ${v.restaurantId}, ${user.userId}, 'order.status_changed',
          ${JSON.stringify({orderId: v.orderId, status: v.status})}::jsonb
        FROM changed
        RETURNING id
      )
      SELECT id, status FROM changed
    `;
    if (!updated.length) return json(res, 404, { error: "Pedido no encontrado." });
    return json(res, 200, { order: updated[0] });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    return json(res, missingDb ? 503 : 500, { error: missingDb ? "La base de datos aún no está conectada." : "No se pudo procesar la solicitud." });
  }
}
