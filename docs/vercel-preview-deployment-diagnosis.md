# Diagnóstico de Preview en Vercel — ORVIA

Fecha de revisión: 2026-12-06  
Proyecto: `orvia-portal-unificado`  
Rama afectada: `feat/los-originales-pilot-foundation`

## Hechos verificados

- El proyecto Vercel está vinculado al repositorio GitHub `rojectorvia-wq/orvia-atlas0.1`.
- El equipo Vercel identificado usa el plan `Hobby`.
- El proyecto tiene Node.js `24.x` configurado y no tiene framework detectado (`framework: null`).
- En la consulta del 6 de diciembre se revisaron los tres despliegues más recientes de la rama; los tres figuran en estado `ERROR`.
- El despliegue más reciente revisado es `dpl_HEH6eTVpw7PYSXAjgM44SUwEf9sq`, asociado al commit `f1091a6618830e054798fd625504d339a7b0930d` (`test: cover staff restrictions for finance and inventory agents`).
- También falló `dpl_EedRrZsQkgyrReHnQVjrAV5T8zfc` para el commit `9cde28f4919dfbf88f65c55c886f89ef747e5ecc` y `dpl_MErQtjR91pLbp6EA8u1UaXDzm67E` para `b07427111357ab37db51db756721b3dadefa916e`.
- La consulta de eventos de compilación para el despliegue más reciente devolvió una lista vacía, sin mensaje adicional que permita identificar la causa.
- GitHub Actions para el commit `f1091a6618830e054798fd625504d339a7b0930d` completó correctamente los jobs `validation` y `tenant-isolation-postgres` (runs #47680459897 y #47680456058); el commit anterior `9cde28f...` también completó ambos jobs correctamente.
- Los despliegues están vinculados a los SHA correctos de la rama, por lo que Vercel sí recibió los commits nuevos; el fallo sigue sin aportar evidencia de un error de compilación de la aplicación.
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

Diagnóstico ampliado revisado el 6 de diciembre de 2026: CI está completamente verde para el commit `f1091a6618830e054798fd625504d339a7b0930d`, pero los tres despliegues recientes de Preview continúan en `ERROR` y la consulta del despliegue más reciente no devolvió eventos. Causa raíz todavía no confirmada. No se modificaron ajustes de Vercel, no se cambiaron variables de entorno, no se inició un nuevo despliegue manual y no se incurrió en gasto adicional.
