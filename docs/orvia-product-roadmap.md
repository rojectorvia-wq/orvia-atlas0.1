# ORVIA — Plan maestro de producto y arquitectura

**Idioma del producto:** español.  
**Nombre:** ORVIA — Organización, Rendimiento, Ventas, Inteligencia y Automatización.  
**Piloto previsto:** Los Originales.  
**Principio de diseño:** construir por etapas, con pruebas, aislamiento por empresa y autorización humana para operaciones sensibles.

> Este documento es el mapa de producto y el backlog estratégico de ORVIA. Que un módulo aparezca aquí significa que está definido o propuesto; no significa que ya esté programado, conectado o probado. El estado técnico debe comprobarse en el código, las pruebas y los despliegues.

## 1. Visión

ORVIA será una plataforma de gestión e inteligencia operativa para negocios, comenzando por restaurantes. Reunirá administración, ventas, inventario, finanzas, atención al cliente, automatización y análisis en un sistema modular.

La experiencia será sencilla y profesional, con una identidad visual negra y azul y el lema:

**«Que cada decisión te acerque a la mejor versión de tu negocio».**

La expansión a otros sectores y países se estudiará después de validar el producto inicial con restaurantes reales y controles adecuados.

## 2. Principios no negociables

1. **Español primero:** interfaz, documentación, mensajes, informes y soporte en español; otros idiomas se incorporarán mediante localización.
2. **Aislamiento por empresa (multi-tenant):** una empresa nunca podrá consultar datos de otra.
3. **Mínimo privilegio:** usuarios, agentes e integraciones reciben solo los permisos necesarios.
4. **Autonomía gradual:** observar, analizar y recomendar puede automatizarse; pagos, compras, ajustes financieros, cambios de inventario sensibles y publicaciones requieren autorización explícita.
5. **Trazabilidad:** las operaciones importantes registran actor, fecha, motivo, autorización, resultado e identificadores relacionados.
6. **Idempotencia e integridad:** reintentos no deben duplicar pagos, ventas, compras ni movimientos.
7. **Privacidad desde el diseño:** recopilar lo necesario, explicar el uso, limitar conservación y atender solicitudes de los titulares conforme a la ley aplicable.
8. **Seguridad antes que velocidad:** no se habilita una función sensible por el mero hecho de que exista una pantalla.
9. **Pruebas antes de publicar:** cambios pasan por pruebas unitarias, integración, permisos, aislamiento y aceptación.
10. **Separación de entornos:** desarrollo, pruebas, Preview y producción deben estar separados. Preview no debe recurrir a credenciales de producción.
11. **Sin gastos ni conexiones sorpresa:** proveedores de IA, mensajería, pagos, dominios y servicios de pago requieren decisión y autorización del responsable.
12. **No inventar datos:** si faltan registros, ORVIA muestra «sin datos suficientes» en vez de fabricar resultados o predicciones.

## 3. Los 11 agentes ORVIA

Los agentes son asistentes especializados dentro de ORVIA. No son usuarios con autoridad ilimitada.

| Agente | Responsabilidad principal | Límites principales |
|---|---|---|
| **LUCY** | Coordinación, asistente principal, contexto del negocio y comunicación de alertas | No aprueba sus propias recomendaciones ni omite permisos |
| **LUZ** | Finanzas, pagos registrados, cierres, costos y análisis financiero | No realiza pagos ni ajustes sin autorización |
| **JOTE** | Inventario, recetas, movimientos, vencimientos y compras sugeridas | No compra ni ajusta existencias sensibles por cuenta propia |
| **KIKE** | Operaciones, preparación, flujo de pedidos y tareas | No confirma entregas o acciones no verificadas |
| **XEL** | Marketing, campañas, promociones y análisis de resultados | No publica campañas ni consume presupuesto sin aprobación |
| **NANI** | Atención al cliente, consultas, pedidos y seguimiento | Accede solo a los datos necesarios para atender |
| **MEMO** | Documentos, informes, historial y conocimiento del negocio | Extracciones sensibles requieren verificación |
| **JHOA** | Ingeniería, diagnósticos y resolución técnica | No cambia producción ni secretos sin autorización |
| **DARI** | Supervisión, coordinación y seguimiento de autonomía | No sustituye la aprobación humana |
| **VERA** | Seguridad, prevención de errores y revisión de permisos | No modifica ni elimina auditorías |
| **MAX** | Pruebas, calidad, regresiones y validación de resultados | No aprueba por sí solo una publicación |

### Niveles de autonomía

- **Nivel 0 — Consulta:** lectura de datos autorizados.
- **Nivel 1 — Análisis:** detección de patrones y anomalías.
- **Nivel 2 — Recomendación:** propuesta con explicación y evidencia.
- **Nivel 3 — Preparación:** deja una acción lista para revisión, sin ejecutarla.
- **Nivel 4 — Ejecución autorizada:** solo acciones previamente delimitadas, aprobadas, auditadas y reversibles cuando sea posible.

El nivel se asigna por acción y por empresa, no globalmente al agente. Las operaciones financieras y otras acciones sensibles mantienen aprobación humana.

## 4. Mapa de módulos del producto

Los módulos se organizan en dominios. Cada uno tendrá requisitos, permisos, APIs, pruebas, métricas y criterios de aceptación propios.

### A. Núcleo de gestión del restaurante

1. **ORVIA Core / Panel principal:** resumen del negocio, navegación y configuración.
2. **Ventas y pedidos:** toma, seguimiento, estados, cancelaciones justificadas y trazabilidad.
3. **Menú digital y QR:** catálogo, precios, disponibilidad y pedidos.
4. **Pagos y conciliación:** métodos de pago, referencias, confirmación y prevención de duplicados.
5. **Cierre de caja:** efectivo esperado frente a contado, diferencias, ajustes autorizados e historial.
6. **Inventario inteligente:** ingredientes, existencias, movimientos, lotes, vencimientos y alertas.
7. **Recetas y costos:** ingredientes por producto, rendimiento, mermas y costo unitario.
8. **Compras y proveedores:** cotizaciones, órdenes, recepción, cuentas por pagar y pagos parciales.
9. **Operaciones (KIKE):** preparación, tiempos, tareas, incidencias y cumplimiento.
10. **Personal y turnos:** roles, horarios, tareas y asistencia; sin decisiones automatizadas de sanción o despido.

### B. Inteligencia y análisis

11. **Business Intelligence:** ventas, márgenes, productos, horarios y rendimiento.
12. **Financial Intelligence:** flujo de caja, presupuestos, costos, rentabilidad y escenarios.
13. **Predictive Intelligence:** pronósticos con datos suficientes, rangos de incertidumbre y evaluación de precisión.
14. **Risk Intelligence:** riesgos operativos, financieros, tecnológicos y de seguridad.
15. **Smart Pricing:** cálculo orientativo de precios a partir de costos, margen objetivo, impuestos configurados y contexto comercial; aprobación humana del precio final.
16. **Learning Core:** aprendizaje de patrones por empresa, sin mezclar datos privados de distintos clientes.
17. **Data Intelligence / Data Core:** calidad, consistencia, relaciones, procedencia y gobierno de datos.
18. **Performance Center:** disponibilidad, latencia, errores, colas, base de datos y consumo de recursos.

### C. Experiencia de clientes y crecimiento

19. **Customer Experience:** menú, pedidos, estado, información y experiencia de compra.
20. **NANI Customer Intelligence:** consultas, reclamos, seguimiento y preguntas frecuentes.
21. **CRM y fidelización:** preferencias autorizadas, historial necesario, puntos o beneficios configurables y consentimiento.
22. **Marketing Intelligence (XEL):** promociones, campañas, contenido, medición y retorno estimado.
23. **Reservas y lista de espera:** disponibilidad, confirmaciones, cancelaciones y control de capacidad.
24. **Delivery y despacho:** zonas, tarifas, estados y seguimiento cuando exista integración aprobada.
25. **Reputación y comentarios:** clasificación de opiniones y propuestas de mejora, sin publicar respuestas automáticamente.

### D. Plataforma y administración

26. **LUCY Control Center / Command Center:** vista general de ventas, finanzas, inventario, operaciones, alertas y agentes.
27. **Decision History:** historial inmutable de recomendaciones, autorizaciones y resultados.
28. **Notifications Center:** alertas agrupadas, prioridades, preferencias y control anti-spam.
29. **Reports & Documents (MEMO):** informes, archivos, PDF, hojas de cálculo, clasificación y búsqueda.
30. **Integrations Hub:** conexiones externas con permisos acotados, pruebas y revocación.
31. **API & Developer Center:** documentación, versiones, claves con alcance limitado, cuotas y auditoría.
32. **Enterprise Governance:** roles, políticas, aprobaciones y responsabilidades.
33. **Customer Trust / Privacy Center:** transparencia, solicitudes de privacidad, acceso, corrección y eliminación cuando proceda.
34. **Business Continuity:** contingencia, respaldos, recuperación y conciliación posterior a interrupciones.
35. **Quality Intelligence (MAX):** pruebas, calidad, regresiones y criterios de publicación.
36. **Security Center (VERA):** accesos, incidentes, políticas y revisión de configuración.
37. **Maintenance Center:** revisión periódica de seguridad, respaldos, errores, rendimiento y compatibilidad; las actualizaciones no se publican automáticamente.

### E. Expansión y nuevas experiencias

38. **ORVIA Mobile:** aplicación o experiencia móvil conectada al mismo núcleo, sin duplicar bases de datos.
39. **ORVIA Voice Intelligence:** consultas por voz y lectura de respuestas; las órdenes sensibles exigen confirmación.
40. **ORVIA Academy:** tutoriales y formación por rol.
41. **ORVIA Marketplace:** catálogo de integraciones verificadas; permisos, costos y riesgos visibles.
42. **ORVIA Global:** idiomas, monedas, zonas horarias, impuestos y formatos locales.
43. **ORVIA Innovation Lab:** prototipos aislados, evaluación, pruebas y aprobación antes de incorporar cambios.
44. **ORVIA Multiempresa:** espacios, usuarios, datos y agentes separados por empresa.
45. **ORVIA Subscription & Tenant Admin:** planes, límites, facturación del servicio y administración de cuentas, solo cuando el modelo comercial esté definido.

## 5. Ideas adicionales incorporadas al backlog

Estas propuestas amplían el producto sin convertirlas en compromisos de implementación inmediata:

- **Food Safety & Traceability:** temperaturas, limpieza, lotes, vencimientos, alérgenos y registros de control sanitario.
- **Waste & Sustainability:** desperdicio, mermas, consumo de insumos y oportunidades de reducción.
- **Supplier Scorecard:** evaluación de proveedores por precio, calidad, puntualidad y consistencia.
- **Menu Engineering:** popularidad, margen de contribución y equilibrio del menú.
- **Capacity & Demand Planning:** planificación de capacidad, turnos e insumos según demanda estimada.
- **Knowledge Base:** manuales, procedimientos y respuestas verificadas por negocio.
- **Incident Management:** registro, asignación, seguimiento y cierre de incidentes.
- **Data Export & Portability:** exportación controlada de los datos del negocio en formatos comunes.
- **Accessibility:** navegación accesible, contraste, lectura de pantalla, subtítulos y controles claros.
- **Localization & Tax Rules:** configuración regional versionada y revisada por especialistas locales.
- **Customer Feedback Loop:** convertir comentarios y reclamos en oportunidades de mejora.
- **Franchise & Branch Management:** supervisión de sucursales con permisos y consolidación controlada.
- **Audit & Compliance Center:** evidencias de controles, retención, solicitudes y revisiones de cumplimiento.

## 6. Arquitectura de referencia

- **Aplicaciones:** panel web, móvil y experiencia de cliente.
- **Identidad y acceso:** autenticación, sesiones, roles y permisos por empresa.
- **API:** validación de entrada, autorización en servidor, límites y versionado.
- **Dominio:** ventas, pagos, inventario, compras, finanzas, clientes y operaciones.
- **Datos:** PostgreSQL con separación por empresa, restricciones, transacciones y auditoría.
- **Agentes:** cola de tareas, permisos específicos, límites, estados y revisión humana.
- **Integraciones:** adaptadores aislados, secretos protegidos y conexiones revocables.
- **Observabilidad:** logs, métricas, alertas y trazas sin exponer datos sensibles.
- **Entornos:** local, pruebas, Preview y producción, con credenciales separadas.

Los agentes no deben conectarse directamente a la base de datos con permisos generales. Deben usar servicios y APIs autorizados. Las validaciones críticas se repiten dentro de la transacción que ejecuta la operación para evitar cambios de permisos entre la comprobación y la escritura.

## 7. Plan de implementación por etapas

### Etapa 0 — Proteger y estabilizar la base
- Mantener CI verde.
- Revisar límites entre empresas y roles.
- Mantener Preview separado de producción.
- Documentar migraciones y recuperación.
- Resolver el bloqueo de despliegue Preview antes de depender de él.
- No ejecutar migraciones reales ni cambiar producción sin aprobación.

### Etapa 1 — Piloto operativo de Los Originales
- Usuarios y roles.
- Menú y productos.
- Recetas y costos.
- Inventario y movimientos.
- Pedidos y estados.
- Pagos y conciliación.
- Cierre de caja.
- Compras y proveedores.
- Alertas y auditoría.
- Informes básicos.

### Etapa 2 — Inteligencia supervisada
- LUCY como coordinadora.
- LUZ, JOTE, KIKE, NANI y MEMO con tareas delimitadas.
- Cola de tareas y registro de decisiones.
- Risk Intelligence y Quality Intelligence.
- MAX y VERA como controles.
- Recomendaciones sin ejecución sensible automática.

### Etapa 3 — Eficiencia y experiencia
- QR y experiencia del cliente.
- Marketing y fidelización.
- Informes avanzados.
- ORVIA Academy.
- Notificaciones y primeras integraciones, en sandbox.

### Etapa 4 — Aplicaciones y ecosistema
- ORVIA Mobile.
- Voz.
- API para desarrolladores.
- Marketplace.
- Innovation Lab.
- Continuidad y observabilidad ampliadas.

### Etapa 5 — Escala
- Multiempresa robusto.
- Sucursales y franquicias.
- Localización internacional.
- Suscripciones y administración de tenants.
- Expansión a otros sectores, solo tras validar el modelo en restaurantes.

## 8. Criterios de aceptación para cada módulo

Un módulo no se considera terminado solo porque tenga una pantalla. Debe cumplir, según corresponda:

- Requisitos y alcance documentados.
- Permisos verificados en servidor y base de datos.
- Separación entre empresas probada.
- Validación de datos y errores.
- Idempotencia en operaciones repetibles.
- Auditoría de acciones relevantes.
- Pruebas automatizadas y de integración.
- Interfaz en español y estados vacíos claros.
- Accesibilidad básica.
- Documentación de soporte y recuperación.
- Revisión humana para operaciones sensibles.
- Evidencia de CI y prueba en Preview.

## 9. Estado técnico: cómo informar el avance

Mantener cuatro estados distintos para evitar confusiones:

- **Diseñado:** requisitos y comportamiento definidos.
- **En desarrollo:** código en una rama, todavía sin validación completa.
- **Implementado y probado:** código y pruebas verificadas en el entorno indicado.
- **Disponible:** desplegado y validado en el entorno objetivo.

El diseño de un módulo no se contará como implementación. Una prueba local no se contará como despliegue. Un Preview no se contará como producción.

## 10. Estado inicial registrado

Al preparar este plan, existe una base técnica en desarrollo para el piloto, con trabajo previo en APIs, permisos, inventario, finanzas, pedidos, pagos, compras, alertas, tareas de agentes y controles de idempotencia. Parte de ese trabajo cuenta con pruebas automatizadas e integración.

La cobertura exacta debe verificarse contra la rama, los commits y los resultados de CI antes de declarar cualquier módulo como terminado. Los módulos de expansión descritos en este plan son, en su mayoría, diseño y backlog; no deben presentarse como funciones ya disponibles.

## 11. Reglas para continuar el trabajo

- Avanzar de forma gradual y en español.
- Priorizar el piloto de Los Originales antes de la expansión global.
- No reconstruir la demostración ficticia existente sin una decisión expresa.
- No conectar datos reales del restaurante hasta que el entorno Preview y sus pruebas estén aprobados.
- No activar proveedores de IA, workers, WhatsApp, pagos ni servicios de pago sin autorización.
- No hacer merge, migraciones de producción ni cambios de configuración productiva sin aprobación expresa.
- En cada avance informar: qué se modificó, archivos afectados, pruebas ejecutadas, resultado y qué queda pendiente.

---

**Visión final:** ORVIA debe ser una plataforma modular, segura, comprensible y útil para negocios reales. La prioridad no es acumular funciones, sino construir una base confiable y demostrar su valor paso a paso con Los Originales.
