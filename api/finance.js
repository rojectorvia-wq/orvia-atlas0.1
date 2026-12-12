import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const schema = z.object({
  restaurantId: z.string().uuid(),
  transactionType: z.enum(["income", "expense"]),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).default(""),
  amountCop: z.number().int().positive().max(1000000000),
  paymentMethod: z.enum(["efectivo", "transferencia", "tarjeta", "otro"]).default("otro"),
  relatedOrderId: z.string().uuid().optional(),
  occurredAt: z.string().datetime({ offset: true }).optional()
});
function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
export default async function handler(req, res) {
  if (!["GET", "POST"].includes(req.method)) return methodNotAllowed(res, ["GET", "POST"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });
  try {
    const sql = db();
    if (req.method === "GET") {
      const restaurantId = String(req.query.restaurantId || "");
      if (!z.string().uuid().safeParse(restaurantId).success) return json(res, 400, { error: "Restaurante no válido." });
      const access = await sql`SELECT role FROM restaurant_members
        WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
      if (!access.length) return json(res, 403, { error: "No tienes acceso a este restaurante." });
      if (![ "owner", "manager" ].includes(access[0].role)) {
        return json(res, 403, { error: "Los datos financieros son visibles solo para el propietario o un encargado." });
      }
      const [transactions, totals] = await Promise.all([
        sql`SELECT id, transaction_type AS "transactionType", category, description,
          amount_cop AS "amountCop", payment_method AS "paymentMethod",
          related_order_id AS "relatedOrderId", occurred_at AS "occurredAt", created_at AS "createdAt"
          FROM financial_transactions WHERE restaurant_id = ${restaurantId}
          ORDER BY occurred_at DESC LIMIT 200`,
        sql`SELECT
          COALESCE(SUM(amount_cop) FILTER (WHERE transaction_type = 'income'
            AND (occurred_at AT TIME ZONE 'America/Bogota')::date = (now() AT TIME ZONE 'America/Bogota')::date), 0)::bigint AS "todayIncomeCop",
          COALESCE(SUM(amount_cop) FILTER (WHERE transaction_type = 'expense'
            AND (occurred_at AT TIME ZONE 'America/Bogota')::date = (now() AT TIME ZONE 'America/Bogota')::date), 0)::bigint AS "todayExpenseCop",
          COALESCE(SUM(amount_cop) FILTER (WHERE transaction_type = 'income'), 0)::bigint AS "allIncomeCop",
          COALESCE(SUM(amount_cop) FILTER (WHERE transaction_type = 'expense'), 0)::bigint AS "allExpenseCop"
          FROM financial_transactions WHERE restaurant_id = ${restaurantId}`
      ]);
      return json(res, 200, { transactions, totals: totals[0] });
    }

    const parsed = schema.safeParse(bodyOf(req));
    if (!parsed.success) return json(res, 400, { error: "Revisa el tipo, categoría, importe y medio de pago." });
    const v = parsed.data;
    const access = await sql`SELECT role FROM restaurant_members
      WHERE restaurant_id = ${v.restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
    if (!access.length) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (!["owner", "manager"].includes(access[0].role)) {
      return json(res, 403, { error: "Solo el propietario o un encargado puede registrar movimientos financieros." });
    }

    const transactionId = randomUUID();
    const inserted = await sql`
      WITH locked_restaurant AS MATERIALIZED (
        SELECT id FROM restaurants WHERE id = ${v.restaurantId} FOR UPDATE
      ), open_day AS MATERIALIZED (
        SELECT locked_restaurant.id
        FROM locked_restaurant
        WHERE NOT EXISTS (
          SELECT 1 FROM cash_closings
          WHERE restaurant_id = locked_restaurant.id
            AND closing_date = (COALESCE(${v.occurredAt ?? null}::timestamptz, now()) AT TIME ZONE 'America/Bogota')::date
        )
      ), created AS (
        INSERT INTO financial_transactions
          (id, restaurant_id, transaction_type, category, description, amount_cop,
            payment_method, related_order_id, occurred_at, created_by)
        SELECT ${transactionId}, ${v.restaurantId}, ${v.transactionType}, ${v.category},
          ${v.description}, ${v.amountCop}, ${v.paymentMethod},
          ${v.relatedOrderId ?? null}, COALESCE(${v.occurredAt ?? null}::timestamptz, now()), ${user.userId}
        FROM open_day
        RETURNING id, transaction_type AS "transactionType", category, description,
          amount_cop AS "amountCop", payment_method AS "paymentMethod",
          related_order_id AS "relatedOrderId", occurred_at AS "occurredAt"
      ), audit AS (
        INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
        SELECT ${v.restaurantId}, ${user.userId}, 'finance.transaction_created',
          ${JSON.stringify({ transactionId, transactionType: v.transactionType, category: v.category, amountCop: v.amountCop })}::jsonb
        FROM created
        RETURNING id
      )
      SELECT * FROM created
    `;
    if (!inserted.length) return json(res, 409, { error: "La caja de esa fecha ya fue cerrada. No se pueden agregar movimientos retroactivos." });
    return json(res, 201, { transaction: inserted[0] });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    const invalidReference = error?.code === "23503";
    const cashAlreadyClosed = error?.constraint === "orvia_cash_close_guard"
      || String(error?.message || "").includes("ORVIA_CASH_ALREADY_CLOSED");
    return json(res, missingDb ? 503 : cashAlreadyClosed ? 409 : invalidReference ? 400 : 500, {
      error: missingDb ? "La base de datos aún no está conectada."
        : cashAlreadyClosed ? "La caja de esa fecha ya fue cerrada. No se pueden agregar movimientos retroactivos."
        : invalidReference ? "El pedido asociado no existe en este restaurante."
        : "No se pudo procesar el movimiento financiero."
    });
  }
}
