import { createHash } from "node:crypto";
import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";
const schema=z.object({
  restaurantId:z.string().uuid(),supplierId:z.string().uuid(),idempotencyKey:z.string().min(8).max(120),
  lines:z.array(z.object({inventoryItemId:z.string().uuid(),quantity:z.number().finite().positive().max(1000000000),unitCostCop:z.number().int().min(0).max(1000000000)})).min(1).max(100),
  amountPaidCop:z.number().int().min(0).max(1000000000000).default(0),
  paymentMethod:z.enum(["efectivo","transferencia","tarjeta","otro"]).optional(),notes:z.string().trim().max(500).default(""),
  invoiceNumber:z.string().trim().max(80).optional().default(""),dueDate:z.string().date().nullable().optional().default(null)
}).refine(v=>v.amountPaidCop===0||!!v.paymentMethod);
function bodyOf(req){if(req.body&&typeof req.body==="object")return req.body;if(typeof req.body==="string"){try{return JSON.parse(req.body)}catch{return {}}}return {}}
const messages={
 ORVIA_PURCHASE_FORBIDDEN:"Tu permiso para registrar compras ya no está vigente.",ORVIA_INVALID_PURCHASE:"La compra contiene datos no válidos.",ORVIA_INVALID_PURCHASE_TERMS:"El número de factura no es válido.",ORVIA_INVALID_PURCHASE_PAYMENT:"Revisa el abono y el medio de pago.",
 ORVIA_DUPLICATE_PURCHASE_ITEM:"No repitas el mismo insumo en una compra.",ORVIA_INVALID_PURCHASE_LINE:"Revisa las cantidades y costos de los insumos.",
 ORVIA_SUPPLIER_NOT_FOUND:"El proveedor no existe o está inactivo.",ORVIA_INVENTORY_ITEM_NOT_FOUND:"Uno de los insumos no existe o está inactivo.",
 ORVIA_PURCHASE_TOTAL_LIMIT:"El total supera el límite permitido.",ORVIA_INVALID_PURCHASE_TOTAL:"El total de la compra no es válido.",
 ORVIA_CASH_ALREADY_CLOSED:"La caja de hoy ya fue cerrada; no se puede registrar este pago.",ORVIA_IDEMPOTENCY_CONFLICT:"La clave de esta operación ya se usó con otros datos."
};
export default async function handler(req,res){
 if(!["GET","POST"].includes(req.method))return methodNotAllowed(res,["GET","POST"]);
 const user=await requireUser(req);if(!user)return json(res,401,{error:"Inicia sesión para continuar."});
 try{
  const sql=db();
  if(req.method==="GET"){
   const restaurantId=String(req.query.restaurantId||"");
   if(!z.string().uuid().safeParse(restaurantId).success)return json(res,400,{error:"Restaurante no válido."});
   const access=await sql`SELECT role FROM restaurant_members WHERE restaurant_id=${restaurantId} AND clerk_user_id=${user.userId} LIMIT 1`;
   if(!access.length)return json(res,403,{error:"No tienes acceso a este restaurante."});
   if(!["owner","manager"].includes(access[0].role))return json(res,403,{error:"Las compras y los saldos de proveedores son visibles solo para el propietario o encargado."});
   const [purchases,inventory,suppliers]=await Promise.all([
    sql`SELECT p.id,p.supplier_id AS "supplierId",p.supplier_name_snapshot AS "supplierName",p.total_cop AS "totalCop",p.amount_paid_cop AS "amountPaidCop",(p.total_cop-p.amount_paid_cop) AS "balanceCop",p.payment_status AS "paymentStatus",p.notes,p.received_at AS "receivedAt",p.invoice_number AS "invoiceNumber",p.due_date AS "dueDate",CASE WHEN p.amount_paid_cop<p.total_cop AND p.due_date IS NOT NULL AND p.due_date<(now() AT TIME ZONE 'America/Bogota')::date THEN 'overdue' WHEN p.amount_paid_cop<p.total_cop THEN 'pending' ELSE 'settled' END AS "dueStatus",CASE WHEN p.amount_paid_cop<p.total_cop AND p.due_date IS NOT NULL THEN GREATEST(((now() AT TIME ZONE 'America/Bogota')::date-p.due_date),0) ELSE 0 END AS "daysOverdue",COALESCE((SELECT jsonb_agg(jsonb_build_object('itemName',pl.item_name_snapshot,'unit',pl.unit,'quantity',pl.quantity,'unitCostCop',pl.unit_cost_cop,'lineTotalCop',pl.line_total_cop) ORDER BY pl.item_name_snapshot) FROM purchase_lines pl WHERE pl.restaurant_id=p.restaurant_id AND pl.purchase_id=p.id),'[]'::jsonb) AS lines FROM purchases p WHERE p.restaurant_id=${restaurantId} ORDER BY p.received_at DESC LIMIT 100`,
    sql`SELECT id,name,unit,quantity,unit_cost_cop AS "unitCostCop" FROM inventory_items WHERE restaurant_id=${restaurantId} AND is_active=TRUE ORDER BY name LIMIT 500`,
    sql`SELECT id,name FROM suppliers WHERE restaurant_id=${restaurantId} AND is_active=TRUE ORDER BY name LIMIT 500`
   ]);
   return json(res,200,{purchases,inventory,suppliers});
  }
  const parsed=schema.safeParse(bodyOf(req));if(!parsed.success)return json(res,400,{error:"Revisa proveedor, insumos, cantidades, costos y abono."});
  const v=parsed.data;
  const access=await sql`SELECT role FROM restaurant_members WHERE restaurant_id=${v.restaurantId} AND clerk_user_id=${user.userId} LIMIT 1`;
  if(!access.length)return json(res,403,{error:"No tienes acceso a este restaurante."});
  if(!["owner","manager"].includes(access[0].role))return json(res,403,{error:"Solo el propietario o encargado puede registrar compras."});
  const fingerprint=createHash("sha256").update(JSON.stringify({supplierId:v.supplierId,lines:v.lines,amountPaidCop:v.amountPaidCop,paymentMethod:v.paymentMethod||null,notes:v.notes,invoiceNumber:v.invoiceNumber,dueDate:v.dueDate})).digest("hex");
  const rows=await sql`SELECT orvia_receive_purchase(${v.restaurantId},${v.supplierId},${v.idempotencyKey},${fingerprint},${JSON.stringify(v.lines)}::jsonb,${v.amountPaidCop},${v.paymentMethod||null},${v.notes},${user.userId},${v.invoiceNumber},${v.dueDate}::date) AS result`;
  return json(res,201,{purchase:rows[0].result});
 }catch(error){
  const missingDb=error?.message==="DATABASE_URL_NOT_CONFIGURED",message=String(error?.message||"");
  const key=Object.keys(messages).find(k=>message.includes(k));
  return json(res,missingDb?503:key==="ORVIA_PURCHASE_FORBIDDEN"?403:error?.code==="23505"?409:400,{error:missingDb?"La base de datos aún no está conectada.":messages[key]||"No se pudo procesar la compra."});
 }
}
