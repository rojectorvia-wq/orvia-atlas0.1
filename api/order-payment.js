import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const schema = z.object({
  restaurantId: z.string().uuid(),
  orderId: z.string().uuid(),
  idempotencyKey: z.string().trim().min(8).max(120),
  paymentMethod: z.enum(["efectivo", "transferencia", "tarjeta", "otro"]),
  amountCop: z.number().int().positive().max(1000000000),
  paymentReference: z.string().trim().max(120).default("")
});

function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

export default async function handler(req, res) {
  if (req.method !== "POST") return methodNotAllowed(res, ["POST"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });

  const parsed = schema.safeParse(bodyOf(req));
  if (!parsed.success) return json(res, 400, { error: "Revisa el pedido, el importe y el medio de pago." });
  const v = parsed.data;

  try {
    const sql = db();
    const access = await sql`SELECT role FROM restaurant_members
      WHERE restaurant_id = ${v.restaurantId}
        AND clerk_user_id = ${user.userId}
      LIMIT 1`;
    if (!access.length) return json(res, 403, { error: "No tienes acceso a este restaurante." });
    if (!["owner", "manager"].includes(access[0].role)) {
      return json(res, 403, { error: "Solo el propietario o un encargado puede confirmar pagos." });
    }

    const rows = await sql`
      SELECT orvia_capture_order_payment(
        ${v.restaurantId}::uuid,
        ${v.orderId}::uuid,
        ${v.idempotencyKey},
        ${v.paymentMethod},
        ${v.amountCop}::bigint,
        ${v.paymentReference},
        ${user.userId}
      ) AS result
    `;
    const result = rows[0]?.result;
    if (!result) return json(res, 500, { error: "No se recibió confirmación del pago." });
    return json(res, result.replayed ? 200 : 201, { payment: result });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    const code = String(error?.message || "");
    const conflicts = new Set([
      "ORVIA_IDEMPOTENCY_CONFLICT", "ORVIA_PAYMENT_EXCEEDS_BALANCE",
      "ORVIA_CASH_ALREADY_CLOSED", "ORVIA_INSUFFICIENT_STOCK",
      "ORVIA_RECIPE_MISSING", "ORVIA_ORDER_LINES_TOTAL_MISMATCH"
    ]);
    const notFound = code === "ORVIA_ORDER_NOT_FOUND" || code === "ORVIA_RESTAURANT_NOT_FOUND";
    const forbidden = code === "ORVIA_PAYMENT_FORBIDDEN";
    const invalid = code === "ORVIA_INVALID_PAYMENT" || code === "ORVIA_INVALID_IDEMPOTENCY_KEY"
      || code === "ORVIA_INVALID_PAYMENT_REFERENCE";
    return json(res, missingDb ? 503 : forbidden ? 403 : conflicts.has(code) ? 409 : notFound ? 404 : invalid ? 400 : 500, {
      error: missingDb ? "La base de datos aún no está conectada."
        : forbidden ? "Tu permiso para confirmar pagos ya no está vigente."
        : code === "ORVIA_IDEMPOTENCY_CONFLICT" ? "La clave de operación ya se usó con datos diferentes."
        : code === "ORVIA_PAYMENT_EXCEEDS_BALANCE" ? "El importe supera el saldo pendiente del pedido."
        : code === "ORVIA_CASH_ALREADY_CLOSED" ? "La caja de hoy ya fue cerrada."
        : code === "ORVIA_INSUFFICIENT_STOCK" ? "No hay existencias suficientes para completar el pedido."
        : code === "ORVIA_RECIPE_MISSING" ? "Falta configurar una receta completa para este producto."
        : code === "ORVIA_ORDER_LINES_TOTAL_MISMATCH" ? "El pedido no tiene líneas válidas o su total no coincide."
        : notFound ? "No se encontró el pedido solicitado."
        : invalid ? "Los datos del pago no son válidos."
        : "No se pudo confirmar el pago."
    });
  }
}
