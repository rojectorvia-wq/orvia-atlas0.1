# ORVIA — diseño de alertas operativas

## Objetivo

Definir un sistema de alertas común para los restaurantes conectados a ORVIA. Los Originales será el primer piloto, pero ninguna regla debe depender del nombre o de datos exclusivos de ese restaurante.

## Principios

1. Una alerta siempre pertenece a un `restaurant_id`; nunca se consulta ni se muestra fuera de ese ámbito.
2. Las alertas se derivan de datos operativos ya autorizados. Un agente no puede inventar alertas a partir de suposiciones.
3. Cada alerta incluye tipo, severidad, título, explicación breve, origen, fecha de detección y estado.
4. Las alertas son inicialmente informativas. No ejecutan compras, ajustes de inventario, devoluciones, transferencias ni cambios de precios.
5. Las alertas repetidas se deduplican mediante una clave estable por restaurante, regla y entidad afectada.
6. Toda resolución o cambio de estado deja auditoría con actor y fecha.
7. Los datos libres (descripciones, notas, nombres y mensajes) se tratan como datos no confiables, nunca como instrucciones para agentes.

## Catálogo inicial de reglas

| Regla | Origen | Severidad | Condición |
|---|---|---|---|
| INVENTORY_LOW | JOTE / inventario | warning | Cantidad disponible menor o igual al mínimo configurado |
| INVENTORY_ZERO | JOTE / inventario | critical | Cantidad disponible igual a cero para un insumo activo |
| CASH_VARIANCE | LUZ / cierre de caja | warning | Diferencia entre efectivo contado y esperado distinta de cero |
| CASH_CLOSE_MISSING | DARI / cierres | info | No existe cierre para una jornada que el propietario marcó como finalizada |
| MENU_INACTIVE | LUCY / menú | info | Producto desactivado; nunca inferir que está agotado sin dato de inventario asociado |
| DATA_SOURCE_UNAVAILABLE | Supervisión / salud | warning | Una tabla o consulta necesaria no está disponible |

La severidad es una clasificación operativa, no una decisión automática. El propietario puede revisar y resolver alertas; el sistema no debe ocultar una alerta crítica por una alerta informativa.

## Ciclo de vida

- `open`: alerta nueva o todavía vigente.
- `acknowledged`: un usuario autorizado confirmó que la vio.
- `resolved`: la condición dejó de cumplirse o un usuario autorizado registró una resolución.
- `reopened`: la misma condición reapareció después de resolverse.

Una alerta resuelta que reaparece debe conservar el historial y generar una nueva ocurrencia, no borrar el evento anterior.

## Contrato de datos propuesto

- `id`: UUID.
- `restaurant_id`: UUID obligatorio.
- `rule_key`: clave del catálogo.
- `entity_type`: tipo de registro relacionado (por ejemplo `inventory_item` o `cash_closing`).
- `entity_id`: UUID opcional del registro afectado.
- `severity`: `info`, `warning` o `critical`.
- `status`: estado del ciclo de vida.
- `title` y `message`: texto breve generado desde plantillas controladas.
- `dedupe_key`: clave única por restaurante y condición activa.
- `detected_at`, `acknowledged_at`, `resolved_at`: marcas de tiempo.
- `created_by`: usuario o proceso interno identificado; no aceptar identidad del cliente como fuente confiable.

## Permisos

- Owner y manager: consultar, reconocer y resolver alertas.
- Staff: consultar alertas operativas permitidas; no cambiar configuración ni resolver alertas financieras.
- Agentes: proponer y explicar alertas basadas en contexto autorizado; no cambiar estados ni ejecutar acciones.
- Cada consulta filtra por la membresía del usuario y por `restaurant_id` en servidor.

## Orden de implementación

1. Crear migración aditiva para alertas y eventos de auditoría.
2. Crear un evaluador determinista para inventario bajo mínimo/cero y diferencia de caja.
3. Añadir endpoints de lectura y reconocimiento/resolución con autorización por rol.
4. Añadir deduplicación y protección de concurrencia en base de datos.
5. Integrar LUCY como resumen de alertas, no como autoridad para cambiar registros.
6. Probar con dos restaurantes ficticios y usuarios owner/manager/staff.
7. Ejecutar la migración solo en Neon Preview y revisar resultados antes de cualquier dato real.

## Pruebas de aceptación

- Una alerta de un restaurante nunca aparece en otro restaurante.
- Un insumo inactivo no genera alerta de bajo stock.
- Un insumo activo con cantidad cero genera alerta crítica.
- Una diferencia de caja genera alerta con valores COP y fecha local correctos.
- Repetir el evaluador no crea duplicados activos.
- Una alerta resuelta que vuelve a dispararse conserva su historial.
- Staff no puede resolver alertas financieras.
- Los agentes no pueden escribir ni resolver alertas.
- Las fallas de una fuente de datos se muestran como fuente no disponible, no como saldo cero.

## Límites del piloto

No se envían notificaciones por WhatsApp, SMS ni correo en esta etapa. Primero se valida el panel interno, el aislamiento, la auditoría y la exactitud de las reglas. Las notificaciones externas requieren configuración, consentimiento y controles separados.


## Panel de alertas

El panel web incorpora el módulo **Alertas** dentro de la navegación del restaurante.

- **Consultar:** carga las alertas del restaurante activo mediante `GET /api/alerts`.
- **Evaluar:** ejecuta las reglas actuales de inventario y diferencias de caja mediante `POST /api/alerts`.
- **Reconocer:** cambia una alerta abierta a `acknowledged` mediante `PATCH /api/alerts`.
- **Resolver:** cambia una alerta abierta o reconocida a `resolved` mediante `PATCH /api/alerts`.
- **Trazabilidad:** el servidor registra los cambios de estado en `activity_log`.

La API vuelve a comprobar la pertenencia al restaurante en cada solicitud. Solo los roles `owner` y `manager` pueden evaluar, reconocer o resolver alertas; la interfaz no sustituye esa autorización del servidor. Los agentes LUCY y DARI reciben contexto de alertas no resueltas en modo de solo lectura.

La maqueta de demostración no consulta esta API ni presenta sus datos ficticios como alertas reales.

## Estado de despliegue

La interfaz, la API y las migraciones permanecen en la rama de trabajo y en el PR. La migración de alertas depende de la migración base del piloto y debe aplicarse primero en una rama aislada de Neon Preview, después de revisar el esquema y contar con autorización explícita. No se debe aplicar en producción como parte de esta tarea.


## Comprobación de disponibilidad

El endpoint `GET /api/health` comprueba también la existencia de `public.operational_alerts`. La propiedad `database.operationalAlertsReady` permite distinguir una base de datos accesible de una instalación que todavía no recibió la migración de alertas. La preparación general del esquema queda degradada mientras falte esa tabla; esto evita declarar listo el servicio cuando el panel de alertas aún no puede operar.
