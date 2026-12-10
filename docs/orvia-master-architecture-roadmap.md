# ORVIA — Hoja de ruta de arquitectura (módulos 39–115)

**Estado del documento:** ampliación de diseño conceptual.  
**Proyecto piloto:** Los Originales.  
**Idioma de producto:** español.  
**Principio rector:** «Que cada decisión te acerque a la mejor versión de tu negocio».

> Importante: este documento registra capacidades propuestas y sus reglas. Incluir un módulo aquí no significa que esté programado, conectado, probado ni disponible en producción. El código existente conserva su estado independiente. Toda implementación deberá pasar por desarrollo, pruebas y aprobación antes de afectar datos reales.

## Estados de madurez

- **Diseñado:** alcance, comportamiento y límites definidos.
- **Programado:** existe implementación en el repositorio.
- **Probado:** existen pruebas que verifican el comportamiento.
- **Aprobado para uso:** revisión y autorización explícitas para el entorno correspondiente.

Los módulos de esta hoja de ruta se registran como **Diseñados**, salvo que una revisión técnica posterior documente otro estado.

## Módulos 39–49: precios, menú y experiencia del cliente

### 39. ORVIA Smart Pricing
Calcula costos y márgenes, simula precios, registra historial, analiza promociones y compara referencias de mercado verificables. Advierte cuando un precio podría generar pérdidas. No cambia precios reales sin autorización.

### 40. ORVIA Menu Engineering
Analiza popularidad, ventas y contribución a la rentabilidad de productos; recomienda mejoras de menú, combos y productos a destacar. Explica la evidencia utilizada.

### 41. ORVIA Customer Loyalty
Gestiona puntos, recompensas, cupones, clientes frecuentes y encuestas. Respeta consentimiento, privacidad y reglas configuradas por el negocio.

### 42. ORVIA Demand Intelligence
Estima demanda a partir de datos históricos, horarios y temporadas; compara previsiones con resultados y comunica incertidumbre. No presenta estimaciones como certezas ni realiza compras.

### 43. ORVIA Workforce Intelligence
Organiza personal, roles, turnos, tareas y carga de trabajo. Las decisiones laborales sensibles corresponden a personas autorizadas.

### 44. ORVIA Fraud & Anomaly Detection
Detecta duplicados, movimientos inusuales, diferencias de inventario y accesos anómalos. Una anomalía es una señal para revisar, no una declaración automática de fraude.

### 45. ORVIA Knowledge Base
Organiza manuales, recetas, procedimientos, preguntas frecuentes y documentos con búsqueda, versiones y permisos por rol.

### 46. ORVIA Smart Logistics
Gestiona domicilios, estados de pedidos, asignaciones, tiempos, retrasos e incidencias. Identifica posibles cuellos de botella entre preparación, despacho y entrega.

### 47. ORVIA Reputation Intelligence
Centraliza opiniones y comentarios, identifica temas recurrentes y prepara respuestas sugeridas. No publica respuestas sin autorización.

### 48. ORVIA Smart Waste
Registra desperdicios, vencimientos y motivos de pérdida; compara consumo esperado con registrado y propone mejoras.

### 49. ORVIA Business Simulator
Permite probar escenarios de precios, costos, productos, personal y ventas en un entorno separado. Las simulaciones nunca modifican registros reales.

## Módulos 50–59: crecimiento y gestión empresarial

### 50. ORVIA Business Growth
Define objetivos, evalúa oportunidades, analiza riesgos y hace seguimiento de planes de crecimiento.

### 51. ORVIA Multi-Branch Management
Administra sucursales con datos, inventarios, personal y permisos separados; permite informes consolidados sin mezclar registros operativos.

### 52. ORVIA Contract Intelligence
Organiza contratos, obligaciones, documentos y vencimientos. La extracción de información sensible requiere verificación humana.

### 53. ORVIA Sustainability Intelligence
Registra consumo de agua y energía, residuos y empaques; presenta indicadores y oportunidades de ahorro con datos disponibles.

### 54. ORVIA Personalization Engine
Adapta paneles, accesos rápidos, alertas e informes según preferencias y permisos del usuario.

### 55. ORVIA Business Health
Presenta una visión de finanzas, inventario, ventas, operaciones, clientes, seguridad y pendientes. No oculta problemas detrás de una única puntuación.

### 56. ORVIA Smart Support
Registra solicitudes, clasifica casos, asigna responsables, conserva historial y permite escalar a una persona.

### 57. ORVIA Smart Documents
Lee y clasifica documentos, extrae datos, detecta duplicados y facilita búsquedas y exportaciones. Los datos importantes extraídos se verifican antes de registrarse.

### 58. ORVIA Smart Scheduling
Organiza calendario, tareas, reuniones, mantenimientos, pagos y vencimientos; alerta sobre conflictos de horario.

### 59. ORVIA Global Intelligence
Prepara configuración por idioma, moneda, zona horaria y región. La adaptación fiscal y legal requiere validación local. La primera referencia del proyecto es Colombia.

## Módulos 60–69: simulación, calidad y coordinación

### 60. ORVIA Digital Twin
Crea una representación digital para simular ventas, inventario, precios, productos y horarios. Mantiene separados los datos reales y los escenarios simulados.

### 61. ORVIA Real-Time Intelligence
Muestra indicadores actualizados de ventas, pedidos, inventario, finanzas, alertas, agentes e integraciones, indicando la hora de actualización y posibles retrasos.

### 62. ORVIA Smart Quality
Gestiona listas de verificación, estándares, incidencias, controles y planes de mejora con responsables e historial.

### 63. ORVIA Innovation Intelligence
Registra ideas, evalúa viabilidad, costos y riesgos, y organiza prototipos y pruebas aisladas. No cambia el sistema estable automáticamente.

### 64. ORVIA Resource Intelligence
Analiza consumo, disponibilidad, capacidad y desperdicio de recursos; recomienda ajustes sin ejecutar cambios sensibles.

### 65. ORVIA One Command
Permite consultar ORVIA en español mediante texto o voz. LUCY interpreta solicitudes, consulta solo información autorizada y solicita aclaración cuando sea necesario. Las acciones sensibles requieren aprobación explícita.

### 66. ORVIA Smart Communication
Centraliza comunicaciones con clientes, proveedores y equipos, con plantillas, clasificación y permisos. Los canales externos requieren conexión y consentimiento.

### 67. ORVIA Smart Compliance
Organiza requisitos, documentos, vencimientos y verificaciones; conserva referencias oficiales. No sustituye asesoría profesional ni garantiza cumplimiento legal.

### 68. ORVIA Smart Data Recovery
Gestiona respaldos, integridad, pruebas de restauración y planes de recuperación. Las restauraciones se prueban primero en entornos aislados y requieren autorización.

### 69. ORVIA Agent Intelligence
Coordina los 11 agentes, distribuye tareas, evita duplicados, mide resultados y registra decisiones. Ningún agente puede elevar sus permisos ni eludir aprobaciones.

## Módulos 70–79: memoria, riesgo y expansión

### 70. ORVIA Enterprise Memory
Mantiene memoria e historial independientes por empresa: decisiones, preferencias, procedimientos y aprendizajes. Incluye versiones, corrección de datos desactualizados y permisos de acceso.

### 71. ORVIA Smart Risk Planning
Registra riesgos, evidencia, probabilidad estimada, impacto, responsable, mitigaciones y seguimiento.

### 72. ORVIA Smart Training
Ofrece rutas de aprendizaje por rol, tutoriales, evaluaciones y seguimiento de capacitación.

### 73. ORVIA Smart Workflow
Permite diseñar flujos con condiciones, responsables, aprobaciones, pausas, errores e historial de ejecución.

### 74. ORVIA Executive Intelligence
Prepara resúmenes ejecutivos sobre resultados, alertas, riesgos, oportunidades y objetivos, distinguiendo hechos de recomendaciones.

### 75. ORVIA Self-Audit
Revisa permisos, registros, errores, integridad, respaldos, integraciones y resultados de pruebas. Puede proponer correcciones, pero no cambia producción ni sus propios permisos.

### 76. ORVIA Smart Cost Control
Organiza costos de ingredientes, personal, servicios, proveedores y operaciones; detecta aumentos y compara presupuestos y períodos.

### 77. ORVIA Smart Customer Journey
Analiza las etapas de descubrimiento, consulta, pedido, pago, preparación, entrega y opinión para identificar dificultades.

### 78. ORVIA Smart Supplier Intelligence
Evalúa proveedores según precio, calidad, entregas, acuerdos, incidencias y pagos. Las compras siguen sujetas a aprobación.

### 79. ORVIA Smart Expansion
Evalúa nuevas sedes o mercados con análisis de demanda, costos, competencia, capacidad y riesgos. Presenta escenarios, no garantías.

## Módulos 80–89: integraciones y operaciones avanzadas

### 80. ORVIA Universal Connector
Administra integraciones externas mediante API, credenciales protegidas, permisos mínimos, pruebas, monitoreo y revocación.

### 81. ORVIA Smart Notifications
Clasifica alertas por gravedad, agrupa duplicados, configura horarios y conserva historial. Evita exponer datos financieros sensibles en canales no confiables.

### 82. ORVIA Smart Tax Preparation
Organiza ingresos, gastos, documentos y calendarios tributarios para revisión profesional. No presenta declaraciones ni determina obligaciones definitivas sin validación competente.

### 83. ORVIA Smart Product Development
Gestiona ideas, fichas técnicas, costos, pruebas, aceptación y versiones de nuevos productos. El lanzamiento requiere aprobación.

### 84. ORVIA Smart Business Comparison
Compara períodos, sucursales y unidades del mismo negocio. No mezcla información privada de empresas distintas.

### 85. ORVIA Autonomous Operations
Automatiza tareas repetitivas de bajo riesgo bajo límites configurables, registros, supervisión y controles de pausa. Finanzas, compras y otras acciones sensibles requieren aprobación.

### 86. ORVIA Smart Reputation Protection
Monitorea señales públicas de reputación, identifica problemas recurrentes y organiza reclamaciones. No censura opiniones ni publica respuestas automáticamente.

### 87. ORVIA Smart Capacity Planning
Analiza capacidad de producción, personal, inventario, tiempos y pedidos simultáneos para identificar cuellos de botella.

### 88. ORVIA Smart Knowledge Graph
Relaciona productos, ingredientes, compras, proveedores, ventas y decisiones; muestra procedencia y dependencias de los datos.

### 89. ORVIA Business Benchmark
Compara el negocio con sus propios objetivos y referencias sectoriales legítimas, fechadas y verificables. No utiliza datos privados ajenos.

## Módulos 90–95: gobierno, continuidad e inteligencia central

### 90. ORVIA System Constitution
Define reglas no negociables: seguridad primero, aislamiento de empresas, permisos mínimos, aprobaciones sensibles, auditoría, protección de credenciales, predicciones transparentes y automatizaciones detenibles.

### 91. ORVIA Smart Incident Response
Registra incidentes, gravedad, área afectada, responsables, acciones, evidencias y medidas preventivas.

### 92. ORVIA Smart Cash Flow
Organiza entradas, salidas, cuentas por cobrar y pagar, calendario de obligaciones y escenarios de liquidez. Evita contabilizar dos veces movimientos ya registrados en otros módulos.

### 93. ORVIA Smart Accessibility
Ofrece navegación por teclado, alto contraste, texto ajustable, lectura en voz alta, descripciones y controles accesibles.

### 94. ORVIA Smart Feedback
Recoge opiniones de propietarios, empleados y clientes; organiza propuestas, estado, decisiones y resultados.

### 95. ORVIA Master Intelligence
**Propuesta de capa central de inteligencia.** Reúne únicamente información autorizada de los módulos, detecta relaciones entre problemas y oportunidades, y prepara análisis integrados para LUCY y el propietario.

Funciones propuestas:
- Contexto empresarial unificado con aislamiento por tenant.
- Consultas cruzadas entre módulos autorizados.
- Detección de relaciones y dependencias.
- Síntesis de evidencia, procedencia y fecha de los datos.
- Identificación de contradicciones y datos faltantes.
- Priorización de oportunidades y riesgos.
- Coordinación de agentes sin concederles permisos.
- Recomendaciones explicables y con incertidumbre.
- Historial de análisis y decisiones.
- Aprobación humana antes de ejecutar acciones sensibles.

Master Intelligence no es un permiso superior ni un agente con autoridad ilimitada. Es una capa de análisis y coordinación sometida a la Constitución de ORVIA.



## Módulos 96–101: administración, incorporación y análisis

### 96. ORVIA Smart Administration
Centraliza la configuración administrativa de la empresa: datos generales, sucursales, usuarios, roles, horarios, preferencias, módulos habilitados, notificaciones y parámetros de suscripción. Cada cambio queda auditado y sujeto al permiso correspondiente. No permite que un administrador de una empresa acceda a otra.

### 97. ORVIA Smart Onboarding
Guía la puesta en marcha de un negocio mediante pasos verificables: creación de empresa, sucursales, productos, inventario inicial, usuarios, selección de módulos y tutoriales. Comprueba que la configuración mínima esté completa y señala pendientes antes de habilitar operaciones. No crea datos reales de forma silenciosa.

### 98. ORVIA Smart Data Import
Importa catálogos, inventarios, listas de proveedores y otros datos desde hojas de cálculo o archivos compatibles. Reconoce columnas, valida formatos, detecta duplicados y presenta una vista previa de los cambios. La persona autorizada confirma la importación; los errores se reportan sin ocultarlos.

### 99. ORVIA Smart System Configuration
Administra parámetros de módulos, automatizaciones, límites de uso, alertas, mantenimiento, versiones e integraciones. Registra quién cambió cada ajuste, valida dependencias y permite preparar una reversión. Los cambios de alto impacto requieren aprobación y pruebas previas.

### 100. ORVIA System Intelligence Center
Presenta el estado de módulos, APIs, base de datos, agentes, errores, rendimiento, seguridad, integraciones, versiones y mantenimiento. Utiliza estados claros: Operativo, Requiere atención, Detenido y En desarrollo. Diferencia problemas confirmados de señales que necesitan revisión.

### 101. ORVIA Smart Reports
Convierte datos autorizados del negocio en informes diarios, semanales y mensuales sobre ventas, gastos, resultados, inventario y operaciones. Compara períodos, destaca variaciones, presenta gráficos y permite exportar informes. Cada informe indica su periodo, fecha de actualización y fuentes utilizadas. Es de consulta y análisis: no modifica registros financieros ni inventario.



### 102. ORVIA Smart Approvals
Centraliza solicitudes y autorizaciones para acciones sensibles, como pagos, compras, cambios de precios, publicaciones y modificaciones administrativas. Registra solicitante, alcance, importe o impacto, aprobador, fecha, decisión y motivo. Permite aprobar, rechazar o cancelar solicitudes y evita aprobaciones duplicadas. Verifica permisos vigentes justo antes de ejecutar la acción. Ningún agente puede aprobar su propia solicitud ni elevar sus permisos.

### 103. ORVIA Smart Backup
Planifica y supervisa copias de seguridad de los datos autorizados de cada empresa. Verifica finalización e integridad, conserva versiones según políticas definidas, registra fallos y muestra la fecha de la última copia válida. Permite ensayar restauraciones en entornos aislados y documenta las autorizaciones correspondientes. Una restauración nunca sobrescribe datos reales automáticamente; requiere validación y aprobación explícita.



### 104. ORVIA Smart Security Center
Supervisa señales de seguridad como inicios de sesión, sesiones, permisos, configuraciones, accesos inusuales e incidentes. Registra eventos relevantes, alerta a responsables autorizados y prepara informes con evidencia y recomendaciones. Distingue señales sospechosas de incidentes confirmados. No bloquea usuarios ni modifica permisos de forma irreversible sin autorización y controles de recuperación.

### 105. ORVIA Smart Performance
Mide tiempos de respuesta de APIs, consultas de base de datos, errores, uso de recursos y estabilidad por versión. Identifica procesos lentos y tendencias de degradación, prepara informes técnicos y recomienda optimizaciones. Compara resultados antes y después de cada cambio y exige pruebas de regresión en un entorno separado. No modifica infraestructura ni despliega cambios automáticamente.



### 106. ORVIA Smart User Experience
Organiza la experiencia de uso según el rol y las tareas de cada usuario. Incluye navegación consistente, ayuda contextual, tutoriales, accesos frecuentes, mensajes de error comprensibles y adaptación a móvil, tableta y computador. Recoge señales de dificultad de uso para recomendar mejoras. La simplificación de la interfaz nunca elimina permisos, controles de seguridad ni confirmaciones obligatorias.

### 107. ORVIA Smart Data Quality
Evalúa la integridad, coherencia, actualidad y completitud de los datos de cada restaurante. Detecta duplicados, campos incompletos, relaciones inválidas e inconsistencias entre ventas, pagos e inventario. Genera informes y propone correcciones con trazabilidad. No elimina ni modifica automáticamente datos financieros u operativos; las correcciones relevantes requieren autorización y registro de auditoría.



### 108. ORVIA Smart Offline
Permite continuidad limitada durante interrupciones de conectividad. Detecta el estado de conexión, ofrece consulta de datos previamente autorizados y mantiene una cola local protegida para acciones expresamente admitidas. Al recuperar conexión, sincroniza con idempotencia, valida permisos y estado actual del servidor, detecta conflictos y presenta resultados de sincronización. Las operaciones financieras sensibles no se consideran confirmadas hasta que el servidor las valide. Los conflictos relevantes requieren revisión humana; nunca se duplican ventas ni pagos por una reconexión.



### 109. ORVIA Smart Multi-Language
Permite configurar idioma y formatos regionales por restaurante o usuario, comenzando con español y dejando preparada la expansión a otros idiomas. Gestiona traducciones de interfaz, menús y notificaciones, así como formatos de fecha, hora, moneda y números. Conserva los valores originales y separa la presentación localizada de los datos almacenados. Cambiar idioma o región nunca modifica importes, cantidades ni registros históricos.

### 110. ORVIA Smart Integration Hub
Centraliza las conexiones con servicios externos autorizados, como pagos, facturación y comunicación. Gestiona credenciales de forma segura, permisos mínimos, estado de conexión, errores de sincronización, auditoría y desconexión controlada. Cada integración debe probarse en Preview, aislar los datos por restaurante y contar con autorización antes de acceder a datos reales. No activa proveedores ni incurre en gastos automáticamente.



### 111. ORVIA Smart Data Privacy
Clasifica información pública, interna y confidencial, y aplica controles de acceso según rol, finalidad y necesidad. Limita el acceso de agentes y servicios externos, registra consultas y cambios sensibles, gestiona solicitudes de acceso y políticas de conservación, y facilita procesos autorizados de eliminación o anonimización. Detecta posibles exposiciones y genera informes. Todo tratamiento debe respetar la normativa aplicable y los derechos de las personas; ningún agente accede a datos privados por simple conveniencia.

### 112. ORVIA Smart Business Continuity
Define procesos esenciales, dependencias, responsables y procedimientos alternativos para mantener la operación ante interrupciones. Registra incidentes y duración, coordina tareas de recuperación, verifica el restablecimiento y documenta aprendizajes. Incluye simulaciones controladas en entornos aislados. Toda recuperación que afecte datos reales requiere validación y autorización; no puede sobrescribir información automáticamente.



### 113. ORVIA Smart Business Intelligence
Convierte datos operativos y financieros autorizados en indicadores e informes útiles para la toma de decisiones. Analiza ventas, gastos, productos, tendencias, rentabilidad y resultados frente a objetivos. Presenta recomendaciones explicables, indica el origen y la fecha de los datos, y diferencia hechos, estimaciones y proyecciones. No presenta datos incompletos como resultados confirmados ni ejecuta decisiones empresariales automáticamente.

### 114. ORVIA Smart Goals
Permite definir objetivos empresariales medibles, responsables, plazos y tareas relacionadas. Da seguimiento a metas de ventas, ingresos, gastos, inventario y atención al cliente; mide avances solo cuando hay datos confiables, identifica retrasos y compara resultados con los objetivos establecidos. Recomienda ajustes cuando cambian las condiciones. Modificar metas o comprometer recursos requiere autorización.



### 115. ORVIA Smart Learning
Analiza resultados históricos y compara recomendaciones anteriores con sus resultados observados para identificar patrones y oportunidades de mejora. Puede incorporar correcciones autorizadas y evaluar cambios en modelos o reglas mediante conjuntos de prueba y métricas comparables. Mantiene historial de versiones, procedencia de datos, criterios de evaluación y posibilidad de reversión. Respeta privacidad y calidad de datos; no modifica por sí solo permisos, políticas críticas ni ejecuta acciones empresariales. Los cambios de modelos requieren revisión y aprobación antes de su uso.

## Arquitectura transversal obligatoria

Todos los módulos deberán respetar estas reglas:

1. **Aislamiento por empresa:** cada tenant mantiene sus datos, usuarios, archivos, memoria y agentes separados.
2. **Mínimo privilegio:** cada rol y agente accede únicamente a lo necesario.
3. **Aprobación humana:** pagos, compras, cambios de precios, publicaciones, modificaciones sensibles y operaciones irreversibles requieren autorización explícita.
4. **Auditoría:** registrar actor, acción, fecha, empresa, resultado y motivo cuando corresponda.
5. **Idempotencia:** los reintentos no deben duplicar pagos, ventas, compras ni movimientos.
6. **Integridad transaccional:** operaciones relacionadas deben validarse y confirmarse de forma consistente.
7. **Privacidad:** limitar datos personales, canales y retención a lo necesario y autorizado.
8. **Seguridad de secretos:** nunca exponer credenciales en código cliente, registros o respuestas.
9. **Entornos separados:** desarrollo, pruebas, Preview y producción no comparten datos por accidente.
10. **Pruebas antes de despliegue:** pruebas unitarias, integración, límites entre tenants, permisos, fallos y recuperación.
11. **Observabilidad:** errores, latencia, tareas y estado de integraciones visibles para responsables autorizados.
12. **Reversibilidad:** cambios de alto impacto necesitan plan de reversión y respaldo verificado.
13. **Transparencia de IA:** distinguir datos confirmados, inferencias, predicciones y recomendaciones.
14. **Control humano:** ningún agente puede cambiar su política, elevar privilegios o aprobar su propia acción sensible.

## Dependencias y orden recomendado de implementación

No se recomienda programar los módulos en orden numérico. La secuencia debe priorizar fundamentos y dependencias:

1. Consolidar aislamiento multiempresa, identidad, roles, auditoría e idempotencia.
2. Completar flujos básicos de ventas, pagos, caja, inventario, compras y proveedores.
3. Fortalecer alertas, tareas de agentes, aprobaciones y trazabilidad.
4. Crear reportes y memoria empresarial con procedencia de datos.
5. Incorporar precios, menú, demanda, desperdicio y simulaciones.
6. Incorporar experiencia del cliente, logística y fidelización.
7. Añadir integraciones externas una por una, en Preview y con permisos mínimos.
8. Incorporar automatizaciones de bajo riesgo y supervisión.
9. Desarrollar Master Intelligence cuando existan datos confiables, APIs estables y controles probados.

## Estado de implementación conocido al registrar esta hoja de ruta

La base técnica del proyecto tiene componentes parciales para APIs, permisos, inventario, finanzas, pagos, compras, proveedores, alertas y tareas de agentes. Existen pruebas automatizadas para varias de esas áreas. Esto no implica que los módulos 39–95 estén implementados.

La cola de agentes no equivale a agentes autónomos activos; las reservas de costo de modelos no equivalen a un proveedor de IA conectado. No se deben activar proveedores, workers, integraciones, migraciones de Neon, cambios de producción ni servicios de pago sin autorización explícita.

El PR de trabajo permanece sujeto a revisión y no debe fusionarse sin aprobación explícita.

## Criterio de aceptación para cada módulo

Antes de marcar un módulo como probado o aprobado:
- alcance y propietario funcional definidos;
- permisos y límites documentados;
- pruebas unitarias e integración;
- pruebas de aislamiento entre empresas;
- pruebas de autorización y revocación;
- manejo de duplicados, errores y reintentos;
- auditoría y observabilidad;
- pruebas en entorno aislado;
- revisión humana y aprobación para el entorno objetivo.

---
**Fin de la ampliación de hoja de ruta.** Este documento es planificación de producto y arquitectura; no certifica funciones operativas.
