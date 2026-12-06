# Diagnóstico de Preview en Vercel — ORVIA

Fecha de revisión: 2026-12-06  
Proyecto: `orvia-portal-unificado`  
Rama afectada: `feat/los-originales-pilot-foundation`

## Hechos verificados

- El proyecto Vercel está vinculado al repositorio GitHub `rojectorvia-wq/orvia-atlas0.1`.
- El equipo Vercel identificado usa el plan `Hobby`.
- El proyecto tiene Node.js `24.x` configurado y no tiene framework detectado (`framework: null`).
- En la consulta más reciente se revisaron los diez despliegues más recientes de la rama; los diez figuran en estado `ERROR`.
- El despliegue más reciente revisado es `dpl_FDCG4kzdkK911UVBkW3BgU9NjXgc`, asociado al commit `c7d3a9549ab5b347a7cfb904317498fbf82667b9` (`test: assert SQL placeholder without regex escaping`).
- Ese despliegue informa `BUILD_FAILED` y `Resource provisioning failed`; pasó a estado de error aproximadamente un segundo después de iniciar.
- La consulta de eventos de compilación para ese despliegue devolvió una lista vacía, sin mensaje adicional que permita identificar la causa.
- GitHub Actions para el mismo commit completó correctamente los jobs `validation` y `tenant-isolation-postgres` (run #548), incluida la integración JavaScript contra PostgreSQL desechable, reservas concurrentes de presupuesto y pagos concurrentes.
- El despliegue fallido más reciente está vinculado al SHA correcto de la rama, por lo que Vercel sí recibió el commit nuevo; el fallo continúa siendo de aprovisionamiento y no aporta evidencia de un error de compilación de la aplicación.
- No se modificaron ajustes de Vercel ni variables de entorno, no se ejecutaron migraciones en Neon y no se conectó Preview a Producción.

## Interpretación prudente

La repetición del mismo error de aprovisionamiento en diez despliegues, junto con las pruebas de CI correctas y la ausencia de registros de compilación, hace razonable investigar primero la capa de aprovisionamiento/plataforma y la configuración del proyecto. **No demuestra** que el plan Hobby sea la causa, ni descarta un problema de configuración o plataforma.

El campo `framework: null` merece revisión en el panel junto con Root Directory, Install Command y Build Command. Sin embargo, no se debe seleccionar un framework ni cambiar esos valores por intuición: el proyecto usa una estructura propia y debe verificarse qué configuración corresponde.

No se debe cambiar Node 24, seleccionar una máquina de compilación de pago, actualizar el plan, modificar el proyecto ni repetir despliegues continuamente sin evidencia adicional.

## Siguiente procedimiento seguro

1. Abrir el despliegue fallido en Vercel y comprobar si el panel muestra un mensaje adicional de cuota, capacidad o restricción de cuenta.
2. Revisar en Project Settings los valores actuales de Root Directory, Framework Preset, Install Command, Build Command y Output Directory, sin guardarlos ni modificarlos todavía.
3. Revisar el uso y límites del equipo Hobby en el panel de Vercel. No contratar ni activar servicios de pago como parte de esta revisión.
4. Si Vercel sigue mostrando únicamente `Resource provisioning failed`, conservar el ID del despliegue y solicitar aclaración al soporte oficial de Vercel.
5. Solo después de obtener evidencia, decidir si se requiere un cambio de configuración o un nuevo intento de Preview.
6. Mantener Preview separado de Producción; no aplicar migraciones de Neon ni habilitar el trabajador de IA durante el diagnóstico.

## Estado

Diagnóstico ampliado actualizado al commit `c7d3a954`; CI está completamente verde, pero Preview de Vercel sigue fallando con `Resource provisioning failed` y sin eventos de compilación. Causa raíz todavía no confirmada. No se modificaron ajustes de Vercel, no se cambiaron variables de entorno, no se inició un nuevo despliegue manual y no se incurrió en gasto adicional.
