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
