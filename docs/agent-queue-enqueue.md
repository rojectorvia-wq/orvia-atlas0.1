# Cola de análisis de agentes — contrato inicial

## Estado

La base de datos ya dispone de reclamación con lease y reintentos para tareas `analysis`. Este cambio añade un punto de entrada autenticado para registrar consultas pendientes sin modificar el endpoint síncrono existente `/api/agents`.

El endpoint nuevo es `POST /api/agent-enqueue`. Todavía no existe un trabajador conectado, no se ejecuta ninguna llamada al modelo y no hay integración de interfaz con esta ruta. Una respuesta `202` significa únicamente que la consulta quedó registrada como `queued`.

## Contrato

Campos requeridos:
- `restaurantId`: UUID del restaurante.
- `agentId`: uno de los once agentes registrados en el núcleo ORVIA.
- `message`: consulta de 1 a 1.600 caracteres.
- `idempotencyKey`: clave de 16 a 100 caracteres ASCII permitidos.

Protecciones:
- Requiere sesión Clerk y pertenencia vigente al restaurante.
- Conserva la regla de LUZ: solo propietario o encargado; se rechaza antes de contar uso o insertar tarea.
- Limita a cinco consultas por usuario y restaurante en diez minutos.
- El cliente no puede elegir `task_type`, estado, número de intentos ni `dedupe_key`; el servidor fuerza `analysis`, `queued` y tres intentos.
- La clave de deduplicación se calcula en servidor y queda limitada por el índice único al restaurante. La huella de agente y mensaje impide reutilizar la misma clave para una solicitud distinta.
- El cuerpo conserva el rol observado al encolar solo como dato informativo. Un trabajador futuro debe volver a consultar la membresía y reconstruir el contexto operativo autorizado antes de leer datos sensibles; nunca debe confiar en ese rol almacenado.
- La respuesta declara `actionsExecuted: false`. Este endpoint no llama al modelo, no altera inventario, pedidos, pagos ni configuración.

## Respuestas

- `202`: tarea pendiente registrada o repetición idempotente de la misma solicitud.
- `400`: datos inválidos.
- `401`: sesión ausente o inválida.
- `403`: restaurante no autorizado o LUZ solicitada por personal.
- `409`: clave de idempotencia reutilizada con agente o contenido diferente.
- `429`: límite temporal alcanzado.
- `503`: base de datos no configurada.

## Condiciones antes de conectar un trabajador

1. Autenticación interna del trabajador con secreto dedicado y comparación en tiempo constante; nunca exponerlo al navegador.
2. Reclamar exclusivamente tareas `analysis` mediante `orvia_claim_agent_task`.
3. Volver a validar membresía, rol y permisos antes de construir el contexto de cada tarea.
4. Aplicar presupuesto y reserva de uso del modelo también al camino asíncrono; controlar costes ante reintentos.
5. Reintentar solo fallos transitorios; no reintentar errores de autenticación, permisos, límites ni configuración.
6. Completar o fallar únicamente mediante las funciones SQL protegidas por lease.
7. Publicar resultados solo al solicitante autorizado y dentro del mismo restaurante.
8. Añadir pruebas de trabajador, expiración de lease, reintento, revocación de membresía y límites de gasto antes de activar ejecución automática.

No activar el trabajador ni aplicar migraciones en una base real hasta superar las pruebas y obtener aprobación explícita.

## Consulta del estado de una tarea

La ruta `GET /api/agent-task-status?restaurantId=<uuid>&taskId=<uuid>` permite consultar el avance sin exponer el historial completo:
- Requiere sesión y membresía vigente en el restaurante.
- Propietarios y encargados pueden consultar tareas del restaurante.
- El personal solo puede consultar tareas solicitadas por su propia cuenta.
- Si el rol actual es personal, se bloquea la entrega de resultados de LUZ y JOTE para evitar que sobreviva un permiso financiero o de costos revocado después de generar el informe.
- Solo devuelve la respuesta cuando la tarea está completada; los errores exponen únicamente un código seguro.
- Es una lectura; no aprueba ni ejecuta acciones.

## Bloqueo previo a un trabajador que llame al modelo

El repositorio ya contiene componentes de reserva de costes y una función de ciclo de vida que evita reenvíos ambiguos, pero el adaptador PostgreSQL exige un ejecutor transaccional con conexión dedicada y no está conectado a las rutas actuales. El cliente Neon HTTP usado por las APIs no debe pasarse como si ofreciera transacciones de conexión dedicadas. Por tanto, no se conectará aún un trabajador que invoque el proveedor: primero debe integrarse y probarse el adaptador transaccional de reservas, con presupuesto por restaurante, liquidación de coste real y estado desconocido ante resultados ambiguos. Sin esa capa, los reintentos podrían generar llamadas duplicadas o gasto no contabilizado.


## Auditoría de preparación del presupuesto — 2026-12-06

La revisión del árbol de esta rama confirmó los siguientes bloqueos concretos:

- El esquema `restaurant_model_budgets`, `model_rate_cards` y `model_cost_reservations` solo existe como propuesta en `docs/sql/proposed_restaurant_model_cost_reservations_0.6.sql`; no hay una migración activa equivalente dentro de `db/migrations/`.
- `package.json` no declara `pg` ni `@vercel/functions`. El runner de `node-postgres-transaction-runner.mjs` es una abstracción probada con un pool simulado; todavía no existe un pool real configurado.
- La decisión técnica documentada exige confirmar primero Fluid Compute, runtime Node, URL pooled de Preview y presupuesto global de conexiones por instancia. Esos datos no están confirmados en el repositorio.
- `api/_lib/db.js` continúa usando Neon HTTP para consultas normales. No debe cambiarse globalmente ni usarse como sustituto de una transacción interactiva con bloqueos.
- El ciclo `executeReservedModelCall` conserva la reserva como `unknown` cuando el resultado del proveedor o la liquidación es ambiguo; una reserva duplicada no autoriza un segundo envío. Esta protección está probada con dobles, pero falta validación de integración PostgreSQL real.

### Puertas de salida obligatorias

1. Confirmar configuración de runtime y conexiones de Vercel sin modificar Producción.
2. Preparar migración de presupuesto como propuesta revisable y aplicarla solo a una base Preview aislada con autorización.
3. Conectar un driver transaccional real y probar concurrencia, doble liquidación, rollback y conciliación de estados desconocidos en PostgreSQL.
4. Añadir autenticación interna del trabajador y pruebas de permisos revocados antes de cualquier llamada al proveedor.
5. Mantener el trabajador desactivado hasta que todas las puertas anteriores estén aprobadas.

**Estado actual: cola de tareas y consulta de estado listas para revisión; ejecución asíncrona con IA bloqueada por infraestructura y validación económica pendientes.** No se instalaron dependencias, no se modificó configuración de Vercel, no se aplicó SQL y no se realizaron llamadas facturables.
