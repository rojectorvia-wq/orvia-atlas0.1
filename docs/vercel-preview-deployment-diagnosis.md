# Diagnóstico de Preview en Vercel — ORVIA

Fecha de revisión: 2026-12-06  
Proyecto: `orvia-portal-unificado`  
Rama afectada: `feat/los-originales-pilot-foundation`

## Hechos verificados

- El proyecto Vercel está vinculado al repositorio GitHub `rojectorvia-wq/orvia-atlas0.1`.
- El equipo Vercel identificado usa el plan `Hobby`.
- El proyecto tiene Node.js `24.x` configurado y no tiene framework detectado (`framework: null`).
- Se revisaron los seis despliegues más recientes de esta rama; los seis figuran en estado `ERROR`.
- El despliegue más reciente, asociado al commit `d0b255915d2f4d5745b6298578c41aa411b3518e`, informa `BUILD_FAILED` y `Resource provisioning failed`.
- La consulta de eventos de compilación para ese despliegue devolvió una lista vacía. Por tanto, no hay evidencia suficiente para atribuir el fallo a un archivo, dependencia o comando del proyecto.
- GitHub Actions para el commit de documentación anterior completó correctamente los jobs `validation` y `tenant-isolation-postgres`.

## Interpretación prudente

La repetición del mismo error de aprovisionamiento en varios commits, junto con las pruebas de CI correctas, hace razonable investigar primero la disponibilidad/límites de recursos de Vercel y la configuración del proyecto. **No demuestra** que el plan Hobby sea la causa, ni descarta un problema de configuración o plataforma.

No se debe cambiar Node 24, seleccionar una máquina de compilación de pago, actualizar el plan, modificar el proyecto ni repetir despliegues continuamente sin evidencia adicional.

## Siguiente procedimiento seguro

1. Abrir el despliegue fallido en Vercel y comprobar si el panel muestra un mensaje adicional de cuota, capacidad o restricción de cuenta.
2. Revisar el uso y límites del equipo Hobby en el panel de Vercel. No contratar ni activar servicios de pago como parte de esta revisión.
3. Si Vercel sigue mostrando únicamente `Resource provisioning failed`, conservar el ID del despliegue y solicitar aclaración al soporte/comunidad oficial de Vercel.
4. Solo después de obtener evidencia, decidir si se requiere un cambio de configuración o un nuevo intento de Preview.
5. Mantener el entorno Preview separado de Producción; no aplicar migraciones de Neon ni habilitar el trabajador de IA durante el diagnóstico.

## Estado

Diagnóstico registrado; causa raíz todavía no confirmada. No se modificaron ajustes de Vercel, no se cambiaron variables de entorno, no se inició un nuevo despliegue y no se incurrió en gasto adicional.
