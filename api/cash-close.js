import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const schema = z.object({
  restaurantId: z.string().uuid(),
  closingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  openingCashCop: z.number().int().min(0).max(100000000000).default(0),
  countedCashCop: z.number().int().min(0).max(100000000000),
  notes: z.string().trim().max(500).default("")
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
        return json(res, 403, { error: "Los cierres de caja son visibles solo para el propietario o un encargado." });
      }
      const closings = await sql`SELECT id, closing_date AS "closingDate",
        cash_income_cop AS "cashIncomeCop", cash_expense_cop AS "cashExpenseCop",
        opening_cash_cop AS "openingCashCop", expected_cash_cop AS "expectedCashCop", counted_cash_cop AS "countedCashCop",
        cash_difference_cop AS "cashDifferenceCop",
        non_cash_income_cop AS "nonCashIncomeCop", non_cash_expense_cop AS "nonCashExpenseCop",
        notes, created_at AS "createdAt"
        FROM cash_closings WHERE restaurant_id = ${restaurantId}
        ORDER BY closing_date DESC LIMIT 60`;
      return json(res, 200, { closings, timezone: "America/Bogota" });
    }
    const parsed = schema.safeParse(bodyOf(req));
    if (!parsed.success) return json(res, 400, { error: "Revisa el restaurante, la fecha y el efectivo contado." });
    const v = parsed.data;
    const access = await sql`SELECT role FROM restaurant_members
      WHERE restaurant_id = ${v.restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
    if (!access.length) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (!["owner", "manager"].includes(access[0].role)) {
      return json(res, 403, { error: "Solo el propietario o un encargado puede cerrar caja." });
    }
    const rows = await sql`
      WITH locked_restaurant AS MATERIALIZED (
        SELECT id FROM restaurants WHERE id = ${v.restaurantId} FOR UPDATE
      ), day AS (
        SELECT COALESCE(${v.closingDate ?? null}::date, (now() AT TIME ZONE 'America/Bogota')::date) AS closing_date
      ), totals AS (
        SELECT day.closing_date,
          COALESCE(SUM(ft.amount_cop) FILTER (WHERE ft.transaction_type = 'income' AND ft.payment_method = 'efectivo'), 0)::bigint AS cash_income_cop,
          COALESCE(SUM(ft.amount_cop) FILTER (WHERE ft.transaction_type = 'expense' AND ft.payment_method = 'efectivo'), 0)::bigint AS cash_expense_cop,
          COALESCE(SUM(ft.amount_cop) FILTER (WHERE ft.transaction_type = 'income' AND ft.payment_method <> 'efectivo'), 0)::bigint AS non_cash_income_cop,
          COALESCE(SUM(ft.amount_cop) FILTER (WHERE ft.transaction_type = 'expense' AND ft.payment_method <> 'efectivo'), 0)::bigint AS non_cash_expense_cop
        FROM day CROSS JOIN locked_restaurant
        LEFT JOIN financial_transactions ft
          ON ft.restaurant_id = locked_restaurant.id
          AND (ft.occurred_at AT TIME ZONE 'America/Bogota')::date = day.closing_date
        GROUP BY day.closing_date
      ), created AS (
        INSERT INTO cash_closings (
          restaurant_id, closing_date, cash_income_cop, cash_expense_cop, opening_cash_cop,
          expected_cash_cop, counted_cash_cop, cash_difference_cop,
          non_cash_income_cop, non_cash_expense_cop, notes, created_by
        )
        SELECT ${v.restaurantId}, closing_date, cash_income_cop, cash_expense_cop, ${v.openingCashCop},
          ${v.openingCashCop} + cash_income_cop - cash_expense_cop, ${v.countedCashCop},
          ${v.countedCashCop} - (${v.openingCashCop} + cash_income_cop - cash_expense_cop),
          non_cash_income_cop, non_cash_expense_cop, ${v.notes}, ${user.userId}
        FROM totals
        RETURNING id, closing_date AS "closingDate", cash_income_cop AS "cashIncomeCop",
          cash_expense_cop AS "cashExpenseCop", opening_cash_cop AS "openingCashCop",
          expected_cash_cop AS "expectedCashCop",
          counted_cash_cop AS "countedCashCop", cash_difference_cop AS "cashDifferenceCop",
          non_cash_income_cop AS "nonCashIncomeCop", non_cash_expense_cop AS "nonCashExpenseCop",
          notes, created_at AS "createdAt"
      ), audit AS (
        INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
        SELECT ${v.restaurantId}, ${user.userId}, 'finance.cash_closed',
          jsonb_build_object('closingId', id, 'closingDate', "closingDate",
            'cashDifferenceCop', "cashDifferenceCop") FROM created
        RETURNING id
      )
      SELECT * FROM created
    `;
    if (!rows.length) return json(res, 500, { error: "No se pudo registrar el cierre de caja." });
    return json(res, 201, { closing: rows[0], timezone: "America/Bogota" });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    if (error?.code === "23505") return json(res, 409, { error: "Ya existe un cierre registrado para ese restaurante y fecha." });
    return json(res, missingDb ? 503 : 500, {
      error: missingDb ? "La base de datos aún no está conectada." : "No se pudo procesar el cierre de caja."
    });
  }
}
