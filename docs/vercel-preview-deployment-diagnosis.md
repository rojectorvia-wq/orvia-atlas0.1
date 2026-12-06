# Diagnóstico de Preview en Vercel — ORVIA

Fecha de revisión: 2026-12-06  
Proyecto: `orvia-portal-unificado`  
Rama afectada: `feat/los-originales-pilot-foundation`

## Hechos verificados

- El proyecto Vercel está vinculado al repositorio GitHub `rojectorvia-wq/orvia-atlas0.1`.
- El equipo Vercel identificado usa el plan `Hobby`.
- El proyecto tiene Node.js `24.x` configurado y no tiene framework detectado (`framework: null`).
- En la consulta más reciente se revisaron los diez despliegues más recientes de la rama; los diez figuran en estado `ERROR`.
- El despliegue más reciente revisado es `dpl_C6v6ZM1UsFoiXcAxLk43vAKaQTcA`, asociado al commit `1d3bee3b39d7155f8cc4dafe45ef5f43f6fee598` (`ci: run JavaScript reservation repository against PostgreSQL`).
- Ese despliegue informa `BUILD_FAILED` y `Resource provisioning failed`.
- El detalle del despliegue indica que el proceso de construcción comenzó y pasó a estado de error en aproximadamente un segundo.
- La consulta de eventos de compilación para el despliegue más reciente devolvió una lista vacía. Tampoco se obtuvieron eventos útiles en la revisión anterior.
- GitHub Actions para el mismo commit completó correctamente los jobs `validation` y `tenant-isolation-postgres`, incluida la integración JavaScript contra PostgreSQL desechable.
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

Diagnóstico ampliado; causa raíz todavía no confirmada. No se modificaron ajustes de Vercel, no se cambiaron variables de entorno, no se inició un nuevo despliegue y no se incurrió en gasto adicional.
