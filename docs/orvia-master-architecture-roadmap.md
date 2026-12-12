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


## Módulos 116–172: catálogo ampliado y consolidación

**Alcance de esta actualización:** se amplía el documento recuperado (que contenía los módulos 39–115) hasta el módulo 172. Los módulos 1–38 no estaban presentes en el archivo recuperado y quedan pendientes de recuperación desde su fuente original; no se reconstruyen por suposición.

**Estado:** todos los módulos de esta sección son propuestas **Diseñadas**. Su inclusión no acredita implementación, pruebas ni disponibilidad en producción.

### Módulos 116–124: decisiones, operación y relación con clientes

### 116. ORVIA Smart Decision Center
Reúne indicadores y evidencia autorizada para ayudar al propietario a comparar alternativas, riesgos y consecuencias. Registra la decisión humana, sus motivos y el resultado observado. No ejecuta decisiones sensibles.

### 117. ORVIA Smart Forecasting
Prepara previsiones de ventas, demanda, inventario y actividad con datos históricos. Expone supuestos, calidad de datos e incertidumbre y compara previsiones con resultados reales. Se consolida con Demand Intelligence (42) y Demand Forecasting (165).

### 118. ORVIA Smart Task Management
Organiza tareas, responsables, prioridades, fechas, dependencias y estados. Mantiene historial y permisos, y se integra con la cola de tareas de agentes sin conceder a los agentes autoridad adicional.

### 119. ORVIA Smart Workforce
Organiza roles, turnos, tareas y carga operativa con acceso restringido. Sus indicadores evalúan procesos y no deben convertirse en vigilancia personal ni decisiones laborales automáticas. Se consolida con Workforce Intelligence (43) y Staff Performance (158).

### 120. ORVIA Smart Business Calendar
Centraliza horarios, eventos, vencimientos, turnos, mantenimientos y fechas administrativas. Detecta conflictos y envía recordatorios según preferencias y permisos. Se integra con Smart Scheduling (58).

### 121. ORVIA Smart Supplier Relations
Conserva contactos, acuerdos, comunicaciones, incidencias y seguimiento de proveedores. Se integra con Supplier Intelligence (78) y Supplier Evaluation (163), sin duplicar el registro maestro de proveedores.

### 122. ORVIA Smart Maintenance
Programa revisiones, registra incidencias, reparaciones, responsables, costos y disponibilidad de equipos. Se conecta con Equipment Management (161) y el inventario de activos, usando un solo historial de mantenimiento.

### 123. ORVIA Smart Marketing Campaigns
Organiza campañas, objetivos, audiencias autorizadas, presupuestos, materiales, fechas y resultados. Exige consentimiento y aprobación antes de publicar o contactar clientes. Se consolida con Reputation, Communication y Marketing existentes.

### 124. ORVIA Smart Customer Feedback
Recoge y clasifica opiniones, quejas y sugerencias; permite asignar responsables y registrar respuestas y mejoras. Se consolida con Smart Feedback (94) y Reputation Intelligence (47).

### Módulos 125–136: calidad, pedidos, control y finanzas

### 125. ORVIA Smart Product Quality
Registra estándares, controles, incidencias y resultados de calidad por producto o proceso. Permite identificar patrones y acciones correctivas verificables. Se integra con Smart Quality (62).

### 126. ORVIA Smart Menu Optimization
Analiza popularidad, costos, margen y disponibilidad para recomendar ajustes al menú. Se consolida con Menu Engineering (40), Smart Pricing (39) y Digital Menu (152).

### 127. ORVIA Smart Order Intelligence
Analiza pedidos, tiempos, estados, errores y cumplimiento. Usa el registro único de pedidos y se integra con Smart Logistics (46) y Order Tracking (156).

### 128. ORVIA Smart Business Alerts
Centraliza alertas de operación, inventario, finanzas y seguridad, con prioridad, responsable, estado y auditoría. Se consolida con Smart Notifications (81), incidentes (91) y alertas ya existentes en el código.

### 129. ORVIA Smart Audit Intelligence
Facilita búsquedas y análisis de registros de auditoría, cambios, aprobaciones y eventos. Conserva procedencia y no permite alterar ni borrar evidencias para ocultar actividad. Se integra con Self-Audit (75) y la auditoría transversal.

### 130. ORVIA Smart Business Score
Presenta indicadores separados por área, con fórmulas, fuentes, fecha y calidad de datos. No reduce la salud del negocio a una puntuación opaca ni compara empresas sin autorización. Se consolida con Business Health (55) y Business Benchmark (89).

### 131. ORVIA Smart Profitability
Analiza ingresos, costos directos e indirectos, márgenes y rentabilidad por producto o período. Evita duplicar asientos y movimientos existentes; explica datos faltantes y supuestos. Se integra con Smart Pricing (39), Cost Control (76) y Business Intelligence (113).

### 132. ORVIA Smart Business Recommendations
Genera recomendaciones explicables a partir de evidencia autorizada, impacto estimado, incertidumbre y riesgos. Registra aceptación o rechazo y resultados. Se integra con Master Intelligence (95) y Decision Center (116), sin ejecutar acciones sensibles.

### 133. ORVIA Smart Franchise Management
Organiza información y controles para modelos de franquicia: unidades, estándares, documentos, indicadores y permisos. Mantiene separación estricta entre empresas y sucursales; no comparte información privada por defecto. Se relaciona con Multi-Branch (51/169) y Compliance (67/167).

### 134. ORVIA Smart Goals Tracking
Da seguimiento a objetivos, responsables, indicadores, plazos y evidencias de avance. Se consolida con Smart Goals (114) y Goals Optimization (172).

### 135. ORVIA Smart Financial Risk
Identifica exposición a liquidez, concentración de proveedores, costos variables, cuentas pendientes y desviaciones presupuestarias. Presenta escenarios y mitigaciones sin prometer resultados ni ejecutar movimientos financieros.

### 136. ORVIA Smart Business Documentation
Organiza documentos administrativos y operativos con categorías, versiones, vencimientos, permisos y trazabilidad. Se consolida con Knowledge Base (45), Smart Documents (57) y el módulo 162.

### Módulos 137–146: análisis, recursos y evolución del sistema

### 137. ORVIA Smart Market Intelligence
Analiza información de mercado obtenida legalmente, con fuentes y fechas verificables. Distingue datos externos, estimaciones e hipótesis; no utiliza datos privados de competidores.

### 138. ORVIA Smart Business Experiments
Permite definir hipótesis, métricas, duración, grupos y criterios de éxito para pruebas controladas. Separa resultados experimentales de operaciones reales y exige autorización antes de cualquier cambio comercial.

### 139. ORVIA Smart Resource Allocation
Analiza capacidad, disponibilidad, costos y prioridades para recomendar asignación de recursos. No modifica turnos, compras ni presupuestos automáticamente. Se integra con Resource Intelligence (64) y Capacity Planning (87).

### 140. ORVIA Smart Business Monitoring
Presenta indicadores y eventos relevantes del negocio, con filtros por período y área. Se consolida con Business Health (55), Real-Time Intelligence (61) y System Intelligence Center (100).

### 141. ORVIA Smart Customization
Permite configurar paneles, preferencias, accesos rápidos y parámetros permitidos por rol. Conserva valores predeterminados seguros y no permite personalizaciones que eludan permisos o controles.

### 142. ORVIA Smart System Updates
Organiza versiones, notas de cambio, compatibilidad, pruebas, aprobaciones y reversión. Los cambios se validan en entornos separados; no se actualiza producción automáticamente.

### 143. ORVIA Smart Data Portability
Permite exportar datos de una empresa en formatos documentados, respetando identidad, permisos, privacidad y límites legales. Registra quién solicitó y autorizó la exportación y evita exponer datos de otros tenants.

### 144. ORVIA Smart System Diagnostics
Reúne diagnósticos de APIs, base de datos, integraciones, agentes, colas y errores para facilitar la investigación técnica. Se consolida con System Intelligence Center (100), Performance (105) e Incident Response (91).

### 145. ORVIA Smart Industry Adaptation
Permite configurar procesos, vocabulario, indicadores y plantillas por sector. Las adaptaciones legales, fiscales y regulatorias requieren fuentes oficiales y validación competente.

### 146. ORVIA Smart Subscription Management
Administra planes, límites, períodos, estado de suscripción y registros de facturación del servicio ORVIA. No realiza cobros ni cambia de plan sin autorización explícita y confirmación del proveedor correspondiente.

### Módulos 147–158: fiabilidad, experiencia y atención

### 147. ORVIA Smart Service Reliability
Mide disponibilidad, errores, latencia e incidentes por servicio y versión. Expone períodos de medición y límites conocidos. Se integra con Performance (105), Diagnostics (144) y Business Continuity (112).

### 148. ORVIA Smart Customer Portal
Ofrece a clientes acceso restringido a menú, productos, pedidos, estados, información y comentarios propios. Valida todas las operaciones en el servidor y evita acceso a datos de otros clientes.

### 149. ORVIA Smart Customer Communication
Centraliza comunicaciones autorizadas, plantillas, actualizaciones de pedidos, preguntas frecuentes y escalamiento humano. Respeta consentimiento, privacidad y límites de cada canal. Se consolida con Smart Communication (66) y Smart Support (56/157).

### 150. ORVIA Smart Customer Loyalty
Administra programas voluntarios de puntos, beneficios y recompensas con reglas transparentes, historial y controles contra duplicados. Se consolida con Customer Loyalty (41).

### 151. ORVIA Smart Customer Insights
Analiza tendencias de compra, productos solicitados, frecuencia y resultados de promociones con datos legítimos y mínimos. Evita inferencias sensibles y permite explicar fuentes y límites del análisis.

### 152. ORVIA Smart Digital Menu
Administra categorías, productos, descripciones, imágenes, precios autorizados, disponibilidad, opciones y presentación mediante QR. Los cambios se publican solo tras validación y aprobación; se consolida con menú y catálogo existentes.

### 153. ORVIA Smart Reservations
Gestiona solicitudes de reserva, disponibilidad, horarios, tamaño del grupo, confirmaciones, cambios y cancelaciones. La confirmación requiere validación de capacidad en el servidor. Es una capacidad operativa que puede añadirse al calendario y al sistema de pedidos, no necesariamente un servicio independiente.

### 154. ORVIA Smart Queue Management
Organiza turnos y filas, estados de atención, estimaciones y cancelaciones. Mantiene reglas transparentes de orden y presenta los tiempos como estimaciones. Se integra con pedidos, portal y capacidad operativa.

### 155. ORVIA Smart Delivery Management
Gestiona pedidos para entrega, direcciones, responsables autorizados, estados, incidencias y tiempos estimados. Se consolida con Smart Logistics (46); no crea un segundo registro de pedidos.

### 156. ORVIA Smart Order Tracking
Muestra al cliente y al personal autorizado el estado de un pedido y su historial. El cliente solo consulta pedidos propios. Se integra con el registro único de pedidos y Smart Logistics (46/155).

### 157. ORVIA Smart Customer Support
Registra solicitudes, clasifica casos, responde preguntas frecuentes autorizadas y escala a una persona cuando sea necesario. Se consolida con Smart Support (56) y Customer Communication (66/149).

### 158. ORVIA Smart Staff Performance
Presenta indicadores operativos relacionados con tareas y procesos, con contexto y permisos. No utiliza métricas aisladas para sancionar ni realiza decisiones laborales automáticas. Se integra con Workforce (43/119) y Task Management (118).

### Módulos 159–168: recursos, proveedores, seguridad y accesibilidad

### 159. ORVIA Smart Waste Management
Registra desperdicios, motivos, cantidades y costos estimados para identificar pérdidas. Se consolida con Smart Waste (48), inventario y costos; no crea un libro de existencias paralelo.

### 160. ORVIA Smart Energy Management
Registra lecturas y costos energéticos, compara períodos e identifica variaciones. Las recomendaciones se basan en datos disponibles; no controla equipos ni instalaciones. Se integra con Sustainability (53).

### 161. ORVIA Smart Equipment Management
Mantiene un registro de equipos, estado, adquisición, disponibilidad y reparaciones. Se consolida con Maintenance (122) y Resource Intelligence (64).

### 162. ORVIA Smart Business Documents
Organiza facturas, comprobantes, acuerdos y documentos del negocio con permisos y versiones. Se consolida con Smart Documents (57), Knowledge Base (45) y Documentation (136).

### 163. ORVIA Smart Supplier Evaluation
Compara proveedores según precios, calidad registrada, entregas e incidencias. Presenta criterios y fuentes; la selección y las compras requieren decisión autorizada. Se integra con Supplier Intelligence (78) y Supplier Relations (121).

### 164. ORVIA Smart Business Simulator
Permite simular precios, costos, ventas, promociones y compras en un entorno aislado. Los escenarios no modifican datos reales. Se consolida con Business Simulator (49) y Digital Twin (60).

### 165. ORVIA Smart Demand Forecasting
Estima demanda y necesidades de inventario, comunica incertidumbre y compara predicciones con resultados. Se consolida con Demand Intelligence (42) y Forecasting (117).

### 166. ORVIA Smart Fraud Detection
Detecta anomalías, duplicados, diferencias y accesos inusuales para revisión. Una señal no demuestra fraude ni autoriza acusaciones o bloqueos automáticos. Se consolida con Fraud & Anomaly Detection (44), Security Center (104) y Audit Intelligence (129).

### 167. ORVIA Smart Compliance
Organiza requisitos, obligaciones, documentos, vencimientos y evidencias con fuentes verificables. No garantiza cumplimiento ni sustituye asesoría profesional. Se consolida con Smart Compliance (67).

### 168. ORVIA Smart Accessibility
Incluye navegación por teclado, contraste, texto ajustable, etiquetas, lectores de pantalla y mensajes comprensibles. Se consolida con Smart Accessibility (93) y debe tratarse como criterio transversal de aceptación de toda interfaz.

### Módulos 169–172: escala, comparación e informes

### 169. ORVIA Smart Multi-Branch Management
Administra sucursales con datos, inventarios, usuarios y permisos separados y permite informes consolidados. Se consolida con Multi-Branch Management (51); no crea una segunda arquitectura multiempresa.

### 170. ORVIA Smart Business Benchmarking
Compara resultados con objetivos propios y referencias externas legítimas, agregadas y verificables. Expone metodología y límites. Se consolida con Business Comparison (84) y Business Benchmark (89).

### 171. ORVIA Smart Business Intelligence Reports
Genera informes diarios, semanales y mensuales a partir de datos autorizados, indicando fuentes y fechas. Se consolida con Smart Reports (101), Business Intelligence (113) y Executive Intelligence (74).

### 172. ORVIA Smart Business Goals Optimization
Ayuda a revisar objetivos, indicadores, plazos y avances y recomienda ajustes explicables. Se consolida con Smart Goals (114) y Goals Tracking (134); los cambios de metas y compromisos de recursos requieren aprobación.

## Consolidación arquitectónica de los módulos 116–172

Los números 116–172 se conservan como historial del catálogo de ideas, pero **no representan 57 subsistemas independientes**. Para evitar duplicación, las capacidades se incorporarán a dominios compartidos:

1. **Pedidos y atención:** pedidos, reservas, filas, domicilios, seguimiento, portal, comunicación y soporte (127, 148–149, 153–157).
2. **Inventario, productos y recursos:** calidad, menú, desperdicio, energía, equipos y capacidad (125–126, 139, 159–161).
3. **Finanzas y proveedores:** rentabilidad, riesgo financiero, evaluación y relación con proveedores (121, 131, 135, 163).
4. **Inteligencia y planificación:** decisiones, previsiones, simulación, insights, comparaciones, informes y objetivos (116–117, 130, 132, 137–138, 140, 151, 164–165, 170–172).
5. **Personas y trabajo:** tareas, calendario, fuerza laboral y métricas operativas (118–120, 158).
6. **Gobierno, seguridad y cumplimiento:** alertas, auditoría, franquicias, actualizaciones, portabilidad, diagnósticos, fraude y cumplimiento (128–129, 133, 142–146, 166–167).
7. **Documentos y conocimiento:** documentación y gestión de archivos empresariales (136, 162).
8. **Experiencia transversal:** accesibilidad, personalización y fidelización (141, 150, 168).
9. **Operación técnica:** fiabilidad, suscripciones y adaptación sectorial (145–147).

### Decisiones de consolidación

- Mantener un único catálogo de productos, inventario, pedidos, pagos, proveedores y documentos.
- Mantener un único sistema de alertas, auditoría, tareas, calendario, informes y aprobaciones.
- Reservas y filas serán capacidades de atención que reutilizan disponibilidad y capacidad; no sistemas aislados.
- Domicilios y seguimiento reutilizarán el mismo pedido y sus estados.
- Los módulos de IA analizarán datos autorizados y recomendarán; no reciben privilegios de ejecución por existir en el catálogo.
- Accesibilidad, privacidad, aislamiento multiempresa, auditoría e idempotencia son requisitos transversales, no complementos opcionales.

## Estado de esta revisión

- Documento recuperado antes de esta actualización: módulos 39–115.
- Módulos añadidos en esta actualización: 116–172.
- Módulos 1–38: no incluidos en el archivo recuperado; requieren recuperar su fuente original antes de declararlos consolidados.
- No se ha marcado ningún módulo nuevo como programado, probado o aprobado para producción.
- Esta actualización modifica únicamente la documentación de arquitectura en la rama indicada. No ejecuta migraciones, no cambia Neon ni Vercel, no activa proveedores o agentes y no fusiona el pull request.
