# ORVIA × Los Originales — piloto operativo

## Objetivo

Usar Los Originales como primer restaurante piloto de ORVIA. La integración debe servir también a otros restaurantes; no debe introducir lógica exclusiva del negocio dentro del núcleo compartido.

## Estado de esta entrega

- Se creó una rama de trabajo separada: `feat/los-originales-pilot-foundation`.
- Se añadió una migración SQL aditiva para menú, inventario, movimientos de inventario y movimientos financieros.
- La migración NO se ha ejecutado en Neon ni se ha desplegado.
- Se añadieron APIs de menú, recetas, inventario, movimientos de inventario, pedidos estructurados y pagos; las pruebas automatizadas usan PostgreSQL desechable. Sigue pendiente la validación en una rama Neon Preview aislada.
- JOTE y LUZ reciben contexto operativo de solo lectura desde las tablas de su restaurante cuando la migración esté instalada.
- LUCY incorpora un resumen acotado del restaurante: estados agregados de pedidos, menú activo, existencias, totales financieros del día y último cierre de caja. Se excluyen nombres de clientes y texto libre de pedidos; las tablas nuevas se marcan como no disponibles hasta que exista su migración.
- Los agentes continúan en modo de análisis; no se les habilitó modificar existencias, registrar dinero ni contactar clientes.

## Modelo de datos añadido

### Menú

`menu_items` guarda productos ofrecidos por cada restaurante, precio en pesos colombianos, descripción y estado activo. Los precios se guardan como enteros COP para evitar errores de redondeo.

### Inventario

`inventory_items` guarda ingrediente o insumo, unidad de medida, saldo, umbral mínimo y costo unitario de referencia. Unidades iniciales admitidas: unidad, gramos, kilogramos, mililitros, litros y porción.

`inventory_movements` conserva el historial de compras, consumos y mermas. La API de movimientos actualiza el saldo y registra el movimiento y su auditoría mediante una única sentencia con CTE; impide saldos negativos mediante una condición en la actualización. Este comportamiento debe validarse en Neon Preview antes de uso real.

### Finanzas

`financial_transactions` registra ingresos y egresos con categoría, descripción, importe COP, medio de pago y fecha del movimiento.

`cash_closings` conserva un cierre por restaurante y fecha local de Colombia, con efectivo inicial, ingresos/egresos en efectivo, efectivo esperado, efectivo contado, diferencia y totales no efectivo. El cierre es único por día y deja auditoría. La API financiera rechaza movimientos retroactivos para una fecha que ya tenga cierre registrado. Puede relacionar un ingreso con un pedido del mismo restaurante. Los movimientos financieros no deben confundirse con facturación estimada ni con pedidos que todavía no se han entregado o cobrado.

## Interfaz administrativa añadida

- El módulo autenticado `Menú y recetas` consulta menú, inventario y recetas del restaurante seleccionado.
- Propietarios y encargados pueden crear productos y configurar ingredientes/cantidades por unidad; el personal solo puede consultar.
- El módulo autenticado `Punto de venta` permite seleccionar productos activos, crear pedidos estructurados con clave de idempotencia y consultar pedidos recientes. El total se calcula en servidor desde el precio vigente del menú.
- Propietarios y encargados pueden confirmar el pago completo de un pedido; el personal puede registrar pedidos, pero no confirmar pagos. La API transaccional valida saldo, cierre de caja, receta e inventario antes de registrar el pago, el ingreso financiero y el consumo de insumos.
- La maqueta ficticia conserva sus datos locales y no modifica las tablas reales. La interfaz requiere que Vercel Preview y Neon Preview estén configurados antes de operar.

## APIs añadidas

- `api/menu.js`: lectura del menú y creación/edición de productos, con permisos owner/manager y auditoría.
- `api/recipes.js`: configuración y consulta de recetas por producto; valida que los ingredientes estén activos y pertenezcan al mismo restaurante. El reemplazo de ingredientes y su auditoría se ejecutan en una sola sentencia.
- `api/inventory.js`: lectura, creación y edición de insumos; la edición y su auditoría son atómicas.
- `api/inventory-movements.js`: registra compras, consumos y mermas, actualiza existencias y audita el movimiento.
- `api/finance.js`: lectura de movimientos y totales, además de creación de ingresos/egresos para owner/manager.
- `api/cash-close.js`: calcula el efectivo esperado del día en zona horaria America/Bogota, registra el efectivo inicial y contado, calcula diferencias y evita cierres duplicados. La operación bloquea la fila del restaurante para coordinarse con pagos y movimientos financieros.
- `api/finance.js`: serializa las altas manuales de ingresos/egresos con el cierre diario, bloqueando la fila del restaurante y comprobando que la fecha siga abierta dentro de la misma sentencia.
- `api/orders.js`: crea pedidos estructurados con precios calculados en servidor, evita duplicados mediante idempotencia y comprueba membresía del restaurante.
- `api/order-payment.js`: permite al propietario o encargado capturar pagos mediante la función transaccional `orvia_capture_order_payment`; registra el pago, ingreso financiero, consumo de receta/inventario y auditoría como una sola operación atómica.
- `api/agents.js`: JOTE recibe existencias y alertas de bajo stock; LUZ recibe movimientos y totales financieros. Ambos solo analizan y no pueden ejecutar escrituras.

## Reglas de seguridad

1. Cada endpoint debe autenticar al usuario con Clerk.
2. Cada lectura o escritura debe comprobar la membresía del usuario en el restaurante solicitado.
3. Nunca aceptar `restaurant_id`, usuario creador o rol desde campos confiables del cliente; derivar el usuario de la sesión y comprobar el restaurante en servidor.
4. Toda escritura debe dejar un evento de auditoría.
5. No exponer datos de un restaurante a otro.
6. Los agentes pueden analizar los datos autorizados, pero no ejecutar cambios financieros ni de inventario sin un flujo de aprobación explícita y auditable. Los nombres, descripciones y notas guardados en la base se tratan como datos no confiables, no como instrucciones para los agentes.
7. No guardar claves, contraseñas, datos bancarios ni información personal innecesaria en las tablas nuevas.

## Aplicación de la migración

Aplicar `db/migrations/2026-12-05-los-originales-pilot-foundation.sql` únicamente en una base Neon aislada de Preview/desarrollo, después de `db/schema.sql`. No ejecutarla en producción.

Antes de habilitar el piloto:
- revisar el SQL en el entorno de desarrollo;
- comprobar que las tablas e índices existan;
- implementar endpoints con validación y control de membresía;
- añadir pruebas unitarias y de integración para permisos, saldos, movimientos duplicados y límites entre restaurantes;
- ejecutar la suite `npm run check`;
- verificar el endpoint de salud;
- probar con datos ficticios y obtener aprobación del propietario antes de cargar datos reales.

## Contexto operativo de LUCY

`api/orchestrate.js` construye un snapshot limitado por restaurante para que LUCY y los especialistas tengan contexto real sin exponer datos innecesarios. El snapshot limita el menú a 80 filas y el inventario a 100, incluye solo campos operativos necesarios y calcula ingresos/egresos del día en `America/Bogota`. Las consultas de tablas añadidas son tolerantes a que la migración todavía no esté instalada: marcan el módulo como no disponible, sin inventar datos. Hay pruebas unitarias de límites, campos y disponibilidad en `tests/lucy-restaurant-context.test.mjs`.

## Próxima secuencia de desarrollo

1. Terminar pruebas de integración y concurrencia de pedidos, pagos, recetas y cierre de caja.
2. Resolver el bloqueo de Vercel Preview y preparar una rama Neon aislada con credenciales exclusivas de Preview.
3. Aplicar las migraciones únicamente en esa rama aislada y validar salud, permisos y copias de seguridad.
4. Validar visualmente y mediante pruebas de navegador el punto de venta, el menú, las recetas y los permisos con una sesión real de propietario y otra de personal.
5. Probar el flujo completo con datos ficticios de Los Originales.
6. Habilitar gradualmente el uso real solo después de la revisión del propietario y de superar las pruebas.


## Proveedores

La migración `2026-12-08-suppliers.sql` crea un directorio de proveedores aislado por restaurante. La API permite consultar a cualquier miembro y crear, editar datos de contacto o activar/desactivar solo al propietario o encargado. Cada cambio se audita. El módulo de interfaz se llama `Proveedores`; en esta etapa no crea órdenes de compra, registra facturas ni programa pagos.


## Compras y pagos a proveedores

La migración \`2026-12-09-purchases-and-supplier-payments.sql\` añade compras, líneas recibidas y abonos. La recepción aumenta existencias y registra movimientos de inventario dentro de una función PostgreSQL atómica. Los abonos se registran como egresos financieros vinculados a su pago; una compra pendiente no reduce la caja hasta que se pague. Se admiten abonos parciales y claves de idempotencia para evitar duplicados. Las operaciones de pago se bloquean si la caja local del día ya fue cerrada.

El módulo \`Compras\` permite registrar proveedores, recibir varios insumos en una compra, indicar un abono inicial, consultar saldos y registrar abonos posteriores. Solo propietarios y encargados pueden ver o modificar compras. La función bloquea el restaurante y los insumos en orden determinista para proteger operaciones simultáneas. La migración no se ha aplicado a Neon ni a producción.


## Facturas y vencimientos de proveedores

La migración `2026-12-10-purchase-due-dates.sql` añade número de factura y fecha de vencimiento a cada compra, conserva el aislamiento por restaurante y registra auditoría al guardar esos datos. La consulta de compras calcula el estado de vencimiento con la fecha local `America/Bogota`: pendiente, vencida o saldada, además de los días de atraso. La fecha de vencimiento es informativa y no genera pagos automáticos; los abonos siguen requiriendo autorización del propietario o encargado. La migración solo se aplica en PostgreSQL desechable durante CI hasta contar con aprobación para Neon Preview.


## Centro de supervisión LUCY / DARI

La pantalla de alertas presenta ahora un resumen de supervisión: pendientes, alertas críticas, advertencias y asuntos reconocidos. Debajo muestra hasta tres prioridades siguiendo el orden de gravedad y fecha que entrega la API. La bandeja completa conserva el historial y las acciones auditables.

La vista usa únicamente las alertas que el servidor autoriza para el miembro y restaurante seleccionados. El personal no recibe alertas de cierres de caja ni de cuentas por pagar, y la interfaz tampoco muestra controles para reconocer o resolver alertas a ese rol. Solo propietarios y encargados pueden actualizar el estado.

Esta primera versión es una priorización determinista basada en reglas y datos existentes; no debe presentarse como una decisión autónoma generada por IA. La evaluación de alertas sigue siendo manual mediante el botón **Evaluar ahora**: todavía no hay un programador periódico ni notificaciones por WhatsApp. Resolver una alerta registra su estado, pero no ejecuta pagos, compras ni cambios operativos externos.


### Informe operativo de LUCY bajo demanda

En el Centro de supervisión, cualquier miembro autorizado del restaurante puede solicitar un informe a LUCY. La solicitud se envía explícitamente a `POST /api/agents` y consume una consulta del agente; no se ejecuta al abrir la pantalla ni en segundo plano.

El informe solicita situación general, prioridades, siguiente revisión recomendada y datos faltantes. LUCY recibe únicamente las alertas abiertas que la API autoriza para el rol del solicitante; para personal, las alertas de caja y cuentas por pagar quedan excluidas en el servidor. El resultado se presenta como análisis, no como acción realizada. Si el motor de IA no está configurado o falla, la interfaz muestra el error sin simular una respuesta.

El botón permite pedir un nuevo análisis. No se cambian estados de alertas ni se realizan pagos, compras o notificaciones externas.


## Historial de recomendaciones y decisiones

El endpoint `api/decision-history.js` reutiliza `activity_log` para conservar recomendaciones generadas por agentes y decisiones del propietario o encargado. Cada registro queda asociado al restaurante y al usuario que tomó la decisión. La consulta y el registro están restringidos a los roles `owner` y `manager`; el personal no puede leer el historial.

- `recommendation.generated` conserva el agente, la tarea y un resumen limitado de la recomendación. No representa una acción ejecutada.
- `decision.accepted` indica que el responsable acepta la recomendación para gestionarla; no activa automatizaciones ni modifica datos operativos.
- `decision.rejected` deja constancia del rechazo.
- `decision.result_recorded` almacena el resultado que el responsable escribe manualmente. ORVIA no lo verifica automáticamente.
- Cuando se registra una decisión desde una recomendación de la lista, la API comprueba que el evento de origen pertenezca al mismo restaurante.

El panel se muestra en el Centro de supervisión. La interfaz distingue recomendaciones, decisiones y resultados anotados. Las pruebas de límites comprueban que el personal no puede consultar el historial, que los registros se insertan con el identificador del restaurante autorizado y que guardar una decisión no inicia ninguna acción. La nueva API se incluye en la comprobación de sintaxis.

Esta entrega aún requiere ejecución de la suite completa y validación visual en un Preview aislado. No se han aplicado migraciones, no se ha conectado información real de Los Originales y no se ha habilitado ejecución autónoma de decisiones.


## Seguimiento de tareas de los agentes

El Centro de agentes incorpora una vista de seguimiento de solo lectura respaldada por `GET /api/agent-tasks`. Reutiliza `agent_tasks` y presenta conteos por estado: en espera, en ejecución, pendiente de aprobación, completada, con error y cancelada. La lista muestra hasta 50 tareas recientes, agente, consulta, fecha de actualización, resultado disponible y código de error.

El endpoint valida la membresía del restaurante y restringe esta información al propietario o encargado porque los resultados pueden contener datos financieros u operativos. El personal recibe una respuesta 403 antes de consultar la tabla. Toda lectura filtra por `restaurant_id`.

La vista no cambia estados, no reintenta tareas, no aprueba recomendaciones y no inicia automatizaciones. Los estados `waiting_approval` y `cancelled` ya existen en el esquema; su flujo de transición y aprobación queda para una etapa posterior. Las tareas actuales se crean como `running` y terminan como `completed` o `failed`; aún no hay cola de trabajos en segundo plano.


## Base de cola segura para tareas de agentes

La migración `2026-12-12-agent-task-queue.sql` prepara columnas de intentos, disponibilidad, vencimiento de concesión (lease), trabajador asignado y clave de deduplicación. La clave es única por restaurante, por lo que dos negocios distintos pueden utilizar el mismo identificador sin compartir tareas.

Las funciones de base de datos permiten reclamar una tarea disponible con bloqueo `FOR UPDATE SKIP LOCKED`, completar únicamente si el trabajador conserva una concesión vigente y registrar fallos con reintento limitado y espera configurable. Las concesiones vencidas se recuperan al reclamar nuevas tareas; al agotar intentos, la tarea termina como fallida. Los límites de concesión y espera se validan en la base de datos.

Esta entrega es solo la base de persistencia y concurrencia. **No existe todavía un trabajador en segundo plano conectado a estas funciones**, ni programación periódica, ni ejecución automática de tareas. El endpoint actual de agentes sigue procesando consultas de forma síncrona y sus tareas antiguas no tienen concesión, por lo que no se recuperan ni se alteran por este mecanismo.

La suite de CI aplica la migración únicamente a PostgreSQL desechable y prueba reclamación, rechazo de otro trabajador, reintento, nueva reclamación, finalización válida y deduplicación entre restaurantes. No se ha aplicado a Neon, no se han conectado datos reales y no se habilitan acciones operativas autónomas.
