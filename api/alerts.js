import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}

const inputSchema = z.object({ restaurantId: z.string().uuid() });

async function getAccess(sql, restaurantId, userId) {
  const rows = await sql`SELECT role FROM restaurant_members
    WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${userId} LIMIT 1`;
  return rows[0] || null;
}

async function upsertAlert(sql, restaurantId, actorUserId, alert) {
  return sql`WITH authorized AS MATERIALIZED (
    SELECT 1 FROM restaurant_members WHERE restaurant_id = ${restaurantId}
      AND clerk_user_id = ${actorUserId} AND role IN ('owner','manager') FOR UPDATE
  )
  INSERT INTO operational_alerts
    (restaurant_id, rule_key, entity_type, entity_id, severity, title, message, dedupe_key)
    SELECT ${restaurantId}, ${alert.ruleKey}, ${alert.entityType}, ${alert.entityId},
      ${alert.severity}, ${alert.title}, ${alert.message}, ${alert.dedupeKey}
    FROM authorized
    ON CONFLICT (restaurant_id, dedupe_key) DO UPDATE SET
      rule_key = EXCLUDED.rule_key,
      entity_type = EXCLUDED.entity_type,
      entity_id = EXCLUDED.entity_id,
      severity = EXCLUDED.severity,
      title = EXCLUDED.title,
      message = EXCLUDED.message,
      status = CASE WHEN operational_alerts.status = 'resolved'
        THEN 'open' ELSE operational_alerts.status END,
      acknowledged_at = CASE WHEN operational_alerts.status = 'resolved'
        THEN NULL ELSE operational_alerts.acknowledged_at END,
      detected_at = CASE WHEN operational_alerts.status = 'resolved'
        THEN now() ELSE operational_alerts.detected_at END,
      resolved_at = CASE WHEN operational_alerts.status = 'resolved'
        THEN NULL ELSE operational_alerts.resolved_at END,
      updated_at = now()
    RETURNING id`;
}

export default async function handler(req, res) {
  if (![ "GET", "POST", "PATCH" ].includes(req.method)) return methodNotAllowed(res, ["GET", "POST", "PATCH"]);
  const user = await requireUser(req);
  if (!user) return json(res, 401, { error: "Inicia sesión para continuar." });

  try {
    const sql = db();
    const source = req.method === "GET" ? req.query : bodyOf(req);
    const parsed = inputSchema.safeParse({ restaurantId: String(source.restaurantId || "") });
    if (!parsed.success) return json(res, 400, { error: "Restaurante no válido." });
    const { restaurantId } = parsed.data;
    const access = await getAccess(sql, restaurantId, user.userId);
    if (!access) return json(res, 403, { error: "No tienes acceso a este restaurante." });

    if (req.method === "GET") {
      const alerts = await sql`WITH current_access AS MATERIALIZED (
        SELECT role FROM restaurant_members
        WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId}
        FOR UPDATE
      )
      SELECT alert.id, alert.rule_key AS "ruleKey", alert.entity_type AS "entityType",
        alert.entity_id AS "entityId", alert.severity, alert.status, alert.title, alert.message,
        alert.detected_at AS "detectedAt", alert.acknowledged_at AS "acknowledgedAt",
        alert.resolved_at AS "resolvedAt"
        FROM operational_alerts AS alert CROSS JOIN current_access
        WHERE alert.restaurant_id = ${restaurantId}
          AND (current_access.role IN ('owner','manager')
            OR alert.entity_type NOT IN ('cash_closing','supplier_purchase'))
        ORDER BY CASE alert.severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
          alert.detected_at DESC LIMIT 200`;
      return json(res, 200, { alerts });
    }

    if (req.method === "PATCH") {
      if (![ "owner", "manager" ].includes(access.role)) return json(res, 403, { error: "Solo el propietario o un encargado puede actualizar alertas." });
      const alertId = String(source.alertId || "");
      const action = String(source.action || "");
      if (!z.string().uuid().safeParse(alertId).success || ![ "acknowledge", "resolve" ].includes(action)) return json(res, 400, { error: "Indica una alerta válida y una acción permitida." });
      const updated = action === "acknowledge"
        ? await sql`WITH authorized AS MATERIALIZED (
            SELECT 1 FROM restaurant_members
            WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId}
              AND role IN ('owner','manager') FOR UPDATE
          ), changed AS (
            UPDATE operational_alerts SET status = 'acknowledged',
              acknowledged_at = COALESCE(acknowledged_at, now()), updated_at = now()
            WHERE id = ${alertId} AND restaurant_id = ${restaurantId}
              AND status = 'open' AND EXISTS (SELECT 1 FROM authorized)
            RETURNING id, status, acknowledged_at AS "acknowledgedAt", resolved_at AS "resolvedAt"
          ), audit AS (
            INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
            SELECT ${restaurantId}, ${user.userId}, 'alerts.acknowledged',
              ${JSON.stringify({ alertId })}::jsonb FROM changed
          ) SELECT * FROM changed`
        : await sql`WITH authorized AS MATERIALIZED (
            SELECT 1 FROM restaurant_members
            WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId}
              AND role IN ('owner','manager') FOR UPDATE
          ), changed AS (
            UPDATE operational_alerts SET status = 'resolved', resolved_at = now(), updated_at = now()
            WHERE id = ${alertId} AND restaurant_id = ${restaurantId}
              AND status IN ('open','acknowledged') AND EXISTS (SELECT 1 FROM authorized)
            RETURNING id, status, acknowledged_at AS "acknowledgedAt", resolved_at AS "resolvedAt"
          ), audit AS (
            INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
            SELECT ${restaurantId}, ${user.userId}, 'alerts.resolved',
              ${JSON.stringify({ alertId })}::jsonb FROM changed
          ) SELECT * FROM changed`;
      if (!updated.length) {
        const current = await getAccess(sql, restaurantId, user.userId);
        if (!current || ![ "owner", "manager" ].includes(current.role))
          return json(res, 403, { error: "Tu permiso para actualizar alertas ya no está vigente." });
        return json(res, 409, { error: "La alerta no existe, ya fue actualizada o no pertenece a este restaurante." });
      }
      return json(res, 200, { updated: true, alert: updated[0] });
    }

    if (![ "owner", "manager" ].includes(access.role)) {
      return json(res, 403, { error: "Solo el propietario o un encargado puede evaluar alertas." });
    }

    const [inventory, closings, supplierPurchases] = await Promise.all([
      sql`WITH authorized AS MATERIALIZED (
        SELECT 1 FROM restaurant_members WHERE restaurant_id = ${restaurantId}
          AND clerk_user_id = ${user.userId} AND role IN ('owner','manager') FOR UPDATE
      )
      SELECT id, name, quantity, minimum_quantity AS "minimumQuantity"
        FROM inventory_items WHERE restaurant_id = ${restaurantId} AND EXISTS (SELECT 1 FROM authorized) AND is_active = TRUE
          AND quantity <= minimum_quantity ORDER BY quantity ASC LIMIT 300`,
      sql`WITH authorized AS MATERIALIZED (
        SELECT 1 FROM restaurant_members WHERE restaurant_id = ${restaurantId}
          AND clerk_user_id = ${user.userId} AND role IN ('owner','manager') FOR UPDATE
      )
      SELECT id, closing_date AS "closingDate", cash_difference_cop AS "cashDifferenceCop"
        FROM cash_closings WHERE restaurant_id = ${restaurantId} AND EXISTS (SELECT 1 FROM authorized)
          AND cash_difference_cop <> 0 ORDER BY closing_date DESC LIMIT 30`,
      sql`WITH authorized AS MATERIALIZED (
        SELECT 1 FROM restaurant_members WHERE restaurant_id = ${restaurantId}
          AND clerk_user_id = ${user.userId} AND role IN ('owner','manager') FOR UPDATE
      )
      SELECT p.id,p.invoice_number AS "invoiceNumber",p.due_date AS "dueDate",
          p.supplier_name_snapshot AS "supplierName",(p.total_cop-p.amount_paid_cop) AS "balanceCop",
          ((p.due_date-(now() AT TIME ZONE 'America/Bogota')::date))::integer AS "daysUntilDue"
        FROM purchases p WHERE p.restaurant_id = ${restaurantId}
          AND p.amount_paid_cop < p.total_cop
          AND p.due_date IS NOT NULL
          AND p.due_date <= (now() AT TIME ZONE 'America/Bogota')::date + 7
          AND EXISTS (SELECT 1 FROM authorized)
        ORDER BY p.due_date ASC LIMIT 200`
    ]);

    const [resolvedInventory, resolvedCash, resolvedSupplierPayables] = await Promise.all([
      sql`WITH authorized AS MATERIALIZED (
        SELECT 1 FROM restaurant_members WHERE restaurant_id = ${restaurantId}
          AND clerk_user_id = ${user.userId} AND role IN ('owner','manager') FOR UPDATE
      )
      UPDATE operational_alerts AS alert
        SET status = 'resolved', resolved_at = now(), updated_at = now()
        WHERE alert.restaurant_id = ${restaurantId} AND EXISTS (SELECT 1 FROM authorized)
          AND alert.entity_type = 'inventory_item'
          AND alert.status IN ('open','acknowledged')
          AND NOT EXISTS (
            SELECT 1 FROM inventory_items AS item
            WHERE item.id = alert.entity_id
              AND item.restaurant_id = alert.restaurant_id
              AND item.is_active = TRUE
              AND item.quantity <= item.minimum_quantity
          )
        RETURNING id`,
      sql`WITH authorized AS MATERIALIZED (
        SELECT 1 FROM restaurant_members WHERE restaurant_id = ${restaurantId}
          AND clerk_user_id = ${user.userId} AND role IN ('owner','manager') FOR UPDATE
      )
      UPDATE operational_alerts AS alert
        SET status = 'resolved', resolved_at = now(), updated_at = now()
        WHERE alert.restaurant_id = ${restaurantId} AND EXISTS (SELECT 1 FROM authorized)
          AND alert.entity_type = 'cash_closing'
          AND alert.status IN ('open','acknowledged')
          AND NOT EXISTS (
            SELECT 1 FROM cash_closings AS closing
            WHERE closing.id = alert.entity_id
              AND closing.restaurant_id = alert.restaurant_id
              AND closing.cash_difference_cop <> 0
          )
        RETURNING id`,
      sql`WITH authorized AS MATERIALIZED (
        SELECT 1 FROM restaurant_members WHERE restaurant_id = ${restaurantId}
          AND clerk_user_id = ${user.userId} AND role IN ('owner','manager') FOR UPDATE
      )
      UPDATE operational_alerts AS alert
        SET status = 'resolved', resolved_at = now(), updated_at = now()
        WHERE alert.restaurant_id = ${restaurantId} AND EXISTS (SELECT 1 FROM authorized)
          AND alert.entity_type = 'supplier_purchase'
          AND alert.status IN ('open','acknowledged')
          AND NOT EXISTS (
            SELECT 1 FROM purchases AS purchase
            WHERE purchase.id = alert.entity_id
              AND purchase.restaurant_id = alert.restaurant_id
              AND purchase.amount_paid_cop < purchase.total_cop
              AND purchase.due_date IS NOT NULL
              AND purchase.due_date <= (now() AT TIME ZONE 'America/Bogota')::date + 7
          )
        RETURNING id`
    ]);

    const refreshed = [];
    for (const item of inventory) {
      const zero = Number(item.quantity) === 0;
      const result = await upsertAlert(sql, restaurantId, user.userId, {
        ruleKey: zero ? "INVENTORY_ZERO" : "INVENTORY_LOW",
        entityType: "inventory_item", entityId: item.id,
        severity: zero ? "critical" : "warning",
        title: zero ? "Insumo agotado" : "Inventario bajo",
        message: zero
          ? `${item.name}: existencia actual en cero.`
          : `${item.name}: existencia ${item.quantity}; mínimo configurado ${item.minimumQuantity}.`,
        dedupeKey: `inventory:${item.id}`
      });
      if (result[0]) refreshed.push(result[0].id);
    }

    for (const closing of closings) {
      const result = await upsertAlert(sql, restaurantId, user.userId, {
        ruleKey: "CASH_VARIANCE", entityType: "cash_closing", entityId: closing.id,
        severity: "warning", title: "Diferencia en cierre de caja",
        message: `Cierre ${closing.closingDate}: diferencia de ${closing.cashDifferenceCop} COP.`,
        dedupeKey: `cash-variance:${closing.id}`
      });
      if (result[0]) refreshed.push(result[0].id);
    }

    for (const purchase of supplierPurchases) {
      const overdue = Number(purchase.daysUntilDue) < 0;
      const amount = new Intl.NumberFormat("es-CO").format(Number(purchase.balanceCop));
      const invoice = purchase.invoiceNumber ? ` factura ${purchase.invoiceNumber}` : "";
      const result = await upsertAlert(sql, restaurantId, user.userId, {
        ruleKey: "SUPPLIER_DUE", entityType: "supplier_purchase", entityId: purchase.id,
        severity: overdue ? "critical" : "warning",
        title: overdue ? "Factura de proveedor vencida" : "Factura próxima a vencer",
        message: overdue
          ? `${purchase.supplierName}${invoice}: saldo pendiente de ${amount} COP; venció el ${purchase.dueDate}.`
          : `${purchase.supplierName}${invoice}: saldo pendiente de ${amount} COP; vence el ${purchase.dueDate}.`,
        dedupeKey: `supplier-due:${purchase.id}`
      });
      if (result[0]) refreshed.push(result[0].id);
    }

    await sql`WITH authorized AS MATERIALIZED (
      SELECT 1 FROM restaurant_members WHERE restaurant_id = ${restaurantId}
        AND clerk_user_id = ${user.userId} AND role IN ('owner','manager') FOR UPDATE
    )
    INSERT INTO activity_log (restaurant_id, actor_user_id, event_type, detail)
      SELECT ${restaurantId}, ${user.userId}, 'alerts.evaluated',
        ${JSON.stringify({
          evaluatedInventoryItems: inventory.length,
          cashClosingsWithVariance: closings.length,
          supplierInvoicesDueWithinSevenDays: supplierPurchases.length,
          automaticallyResolvedInventoryAlerts: resolvedInventory.length,
          automaticallyResolvedCashAlerts: resolvedCash.length,
          automaticallyResolvedSupplierAlerts: resolvedSupplierPayables.length
        })}::jsonb FROM authorized`;

    const alerts = await sql`WITH authorized AS MATERIALIZED (
      SELECT 1 FROM restaurant_members WHERE restaurant_id = ${restaurantId}
        AND clerk_user_id = ${user.userId} AND role IN ('owner','manager') FOR UPDATE
    )
    SELECT id, rule_key AS "ruleKey", entity_type AS "entityType",
      entity_id AS "entityId", severity, status, title, message, detected_at AS "detectedAt"
      FROM operational_alerts WHERE restaurant_id = ${restaurantId} AND EXISTS (SELECT 1 FROM authorized)
      AND status <> 'resolved'
      ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'warning' THEN 1 ELSE 2 END,
        detected_at DESC LIMIT 200`;
    return json(res, 200, {
      evaluated: true, alerts, refreshedCount: refreshed.length,
      automaticallyResolvedCount: resolvedInventory.length + resolvedCash.length + resolvedSupplierPayables.length
    });
  } catch (error) {
    const missingDb = error?.message === "DATABASE_URL_NOT_CONFIGURED";
    const missingAlerts = error?.code === "42P01";
    return json(res, missingDb || missingAlerts ? 503 : 500, {
      error: missingDb ? "La base de datos aún no está conectada."
        : missingAlerts ? "Falta aplicar la migración de alertas en Neon Preview."
        : "No se pudieron consultar o evaluar las alertas."
    });
  }
}
