import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";
const schema=z.object({restaurantId:z.string().uuid(),purchaseId:z.string().uuid(),idempotencyKey:z.string().min(8).max(120),paymentMethod:z.enum(["efectivo","transferencia","tarjeta","otro"]),amountCop:z.number().int().positive().max(1000000000000)});
function bodyOf(req){if(req.body&&typeof req.body==="object")return req.body;if(typeof req.body==="string"){try{return JSON.parse(req.body)}catch{return {}}}return {}}
const messages={ORVIA_PURCHASE_FORBIDDEN:"Tu permiso para registrar pagos a proveedores ya no está vigente.",ORVIA_INVALID_PURCHASE_PAYMENT:"Revisa los datos del pago.",ORVIA_PURCHASE_NOT_FOUND:"Compra no encontrada.",ORVIA_CASH_ALREADY_CLOSED:"La caja de hoy ya fue cerrada.",ORVIA_PAYMENT_EXCEEDS_BALANCE:"El pago supera el saldo pendiente.",ORVIA_IDEMPOTENCY_CONFLICT:"La clave de esta operación ya se usó con otros datos."};
export default async function handler(req,res){
 if(req.method!=="POST")return methodNotAllowed(res,["POST"]);
 const user=await requireUser(req);if(!user)return json(res,401,{error:"Inicia sesión para continuar."});
 const parsed=schema.safeParse(bodyOf(req));if(!parsed.success)return json(res,400,{error:"Revisa el importe y el medio de pago."});
 const v=parsed.data;
 try{
  const sql=db(),access=await sql`SELECT role FROM restaurant_members WHERE restaurant_id=${v.restaurantId} AND clerk_user_id=${user.userId} LIMIT 1`;
  if(!access.length)return json(res,403,{error:"No tienes acceso a este restaurante."});
  if(!["owner","manager"].includes(access[0].role))return json(res,403,{error:"Solo el propietario o encargado puede registrar pagos a proveedores."});
  const rows=await sql`SELECT orvia_pay_purchase(${v.restaurantId},${v.purchaseId},${v.idempotencyKey},${v.paymentMethod},${v.amountCop},${user.userId}) AS result`;
  return json(res,201,{payment:rows[0].result});
 }catch(error){
  const missingDb=error?.message==="DATABASE_URL_NOT_CONFIGURED",message=String(error?.message||"");
  const key=Object.keys(messages).find(k=>message.includes(k));
  return json(res,missingDb?503:key==="ORVIA_PURCHASE_FORBIDDEN"?403:400,{error:missingDb?"La base de datos aún no está conectada.":messages[key]||"No se pudo registrar el pago."});
 }
}
