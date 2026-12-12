import { randomUUID } from "node:crypto";
import { z } from "zod";
import { requireUser } from "./_lib/auth.js";
import { db } from "./_lib/db.js";
import { json, methodNotAllowed } from "./_lib/http.js";

const createSchema = z.object({
  restaurantId: z.string().uuid(),
  name: z.string().trim().min(2).max(120),
  contactName: z.string().trim().max(100).default(""),
  phone: z.string().trim().max(30).default(""),
  email: z.string().trim().max(254).default("").refine(value => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)),
  notes: z.string().trim().max(500).default("")
});
const updateSchema = z.object({
  restaurantId: z.string().uuid(),
  supplierId: z.string().uuid(),
  name: z.string().trim().min(2).max(120).optional(),
  contactName: z.string().trim().max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  email: z.string().trim().max(254).optional().refine(value => value === undefined || !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)),
  notes: z.string().trim().max(500).optional(),
  isActive: z.boolean().optional()
}).refine(value => Object.keys(value).some(key => !["restaurantId","supplierId"].includes(key)));
function bodyOf(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch { return {}; } }
  return {};
}
export default async function handler(req,res) {
  if (!["GET","POST","PATCH"].includes(req.method)) return methodNotAllowed(res,["GET","POST","PATCH"]);
  const user=await requireUser(req);
  if (!user) return json(res,401,{error:"Inicia sesión para continuar."});
  try {
    const sql=db();
    if(req.method==="GET") {
      const restaurantId=String(req.query.restaurantId||"");
      if(!z.string().uuid().safeParse(restaurantId).success) return json(res,400,{error:"Restaurante no válido."});
      const access=await sql`SELECT role FROM restaurant_members WHERE restaurant_id = ${restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
      if(!access.length) return json(res,403,{error:"No tienes acceso a este restaurante."});
      const suppliers=await sql`SELECT id,name,contact_name AS "contactName",phone,email,notes,is_active AS "isActive",created_at AS "createdAt",updated_at AS "updatedAt" FROM suppliers WHERE restaurant_id = ${restaurantId} ORDER BY is_active DESC,name ASC LIMIT 500`;
      return json(res,200,{suppliers});
    }
    if(req.method==="POST") {
      const parsed=createSchema.safeParse(bodyOf(req));
      if(!parsed.success) return json(res,400,{error:"Revisa el nombre y los datos de contacto del proveedor."});
      const v=parsed.data;
      const access=await sql`SELECT role FROM restaurant_members WHERE restaurant_id = ${v.restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
      if(!access.length) return json(res,403,{error:"No tienes acceso a este restaurante."});
      if(!["owner","manager"].includes(access[0].role)) return json(res,403,{error:"Solo el propietario o un encargado puede gestionar proveedores."});
      const id=randomUUID();
      const rows=await sql`WITH authorized AS MATERIALIZED (
        SELECT 1 FROM restaurant_members
        WHERE restaurant_id=${v.restaurantId} AND clerk_user_id=${user.userId}
          AND role IN ('owner','manager') FOR UPDATE
      ), created AS (
        INSERT INTO suppliers (id,restaurant_id,name,contact_name,phone,email,notes)
        SELECT ${id},${v.restaurantId},${v.name},${v.contactName},${v.phone},${v.email},${v.notes}
        FROM authorized
        RETURNING id,name,contact_name AS "contactName",phone,email,notes,is_active AS "isActive"
      ), audit AS (
        INSERT INTO activity_log (restaurant_id,actor_user_id,event_type,detail)
        SELECT ${v.restaurantId},${user.userId},'supplier.created',jsonb_build_object('supplierId',id,'name',name) FROM created
      ) SELECT * FROM created`;
      if(!rows.length) return json(res,403,{error:"Tu permiso para gestionar proveedores ya no está vigente."});
      return json(res,201,{supplier:rows[0]});
    }
    const parsed=updateSchema.safeParse(bodyOf(req));
    if(!parsed.success) return json(res,400,{error:"Actualización de proveedor no válida."});
    const v=parsed.data;
    const access=await sql`SELECT role FROM restaurant_members WHERE restaurant_id = ${v.restaurantId} AND clerk_user_id = ${user.userId} LIMIT 1`;
    if(!access.length) return json(res,403,{error:"No tienes acceso a este restaurante."});
    if(!["owner","manager"].includes(access[0].role)) return json(res,403,{error:"Solo el propietario o un encargado puede gestionar proveedores."});
    const rows=await sql`WITH authorized AS MATERIALIZED (
      SELECT 1 FROM restaurant_members
      WHERE restaurant_id=${v.restaurantId} AND clerk_user_id=${user.userId}
        AND role IN ('owner','manager') FOR UPDATE
    ), changed AS (
      UPDATE suppliers SET
        name=COALESCE(${v.name??null},name),
        contact_name=COALESCE(${v.contactName??null},contact_name),
        phone=COALESCE(${v.phone??null},phone),
        email=COALESCE(${v.email??null},email),
        notes=COALESCE(${v.notes??null},notes),
        is_active=COALESCE(${v.isActive??null},is_active),
        updated_at=now()
      WHERE id=${v.supplierId} AND restaurant_id=${v.restaurantId}
        AND EXISTS (SELECT 1 FROM authorized)
      RETURNING id,name,contact_name AS "contactName",phone,email,notes,is_active AS "isActive"
    ), audit AS (
      INSERT INTO activity_log (restaurant_id,actor_user_id,event_type,detail)
      SELECT ${v.restaurantId},${user.userId},'supplier.updated',jsonb_build_object('supplierId',id) FROM changed
    ) SELECT * FROM changed`;
    if(!rows.length) {
      const current=await sql`SELECT role FROM restaurant_members
        WHERE restaurant_id=${v.restaurantId} AND clerk_user_id=${user.userId} LIMIT 1`;
      if(!current.length || !["owner","manager"].includes(current[0].role))
        return json(res,403,{error:"Tu permiso para gestionar proveedores ya no está vigente."});
      return json(res,404,{error:"Proveedor no encontrado."});
    }
    return json(res,200,{supplier:rows[0]});
  } catch(error) {
    const missingDb=error?.message==="DATABASE_URL_NOT_CONFIGURED";
    return json(res,missingDb?503:error?.code==="23505"?409:500,{error:missingDb?"La base de datos aún no está conectada.":error?.code==="23505"?"Ya existe un proveedor con ese nombre.":"No se pudo procesar el proveedor."});
  }
}
