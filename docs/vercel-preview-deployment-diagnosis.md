# Diagnóstico de Preview en Vercel — ORVIA

Fecha de revisión: 2026-12-06  
Proyecto: `orvia-portal-unificado`  
Rama afectada: `feat/los-originales-pilot-foundation`

## Hechos verificados

- El proyecto Vercel está vinculado al repositorio GitHub `rojectorvia-wq/orvia-atlas0.1`.
- El equipo Vercel identificado usa el plan `Hobby`.
- El proyecto tiene Node.js `24.x` configurado y el campo de framework está en `null`.
- El archivo `vercel.json` en la raíz contiene únicamente `{}`; no define comandos ni directorio de salida.
- No se encontró `.vercel/project.json` en la rama consultada.
- Los cinco despliegues más recientes de la rama consultados figuran en estado `ERROR`.
- El despliegue más reciente, `dpl_ETHvSw2imKwNgPwYEV5w4GWV2W4K`, está asociado al commit validado `ffbc72c1dd4c5d9bc39f13c4e6c52982ac3f7aea`.
- Vercel devuelve `BUILD_FAILED` y el mensaje genérico `Resource provisioning failed`; el despliegue pasa a error aproximadamente un segundo después de iniciarse.
- La consulta de eventos de compilación del despliegue más reciente devuelve una lista vacía. No hay logs que identifiquen una etapa de compilación ni una causa específica.
- GitHub Actions para el commit `ffbc72c1dd4c5d9bc39f13c4e6c52982ac3f7aea` completó correctamente los jobs `validation` y `tenant-isolation-postgres` en los runs #47694219290 y #47694223084.
- Los despliegues consultados contienen el SHA y la rama correctos; Vercel recibe los commits nuevos.
- No se modificaron ajustes de Vercel ni variables de entorno, no se ejecutaron migraciones en Neon y no se conectó Preview a Producción.

## Interpretación prudente

La repetición del fallo de aprovisionamiento, el tiempo muy corto hasta el error y la ausencia de eventos/logs de build apuntan a que el fallo ocurre antes de que podamos diagnosticar una compilación de la aplicación. Esto **no demuestra** que el plan Hobby sea la causa, ni descarta una configuración de proyecto o una incidencia de plataforma.

El campo `framework: null` merece revisión en el panel junto con Root Directory, Framework Preset, Install Command, Build Command y Output Directory. El repositorio contiene una aplicación propia con APIs y archivos estáticos; no se debe seleccionar un framework ni cambiar esos valores por intuición.

## Siguiente procedimiento seguro

1. Abrir el despliegue fallido en Vercel y comprobar si el panel muestra un mensaje adicional de cuota, capacidad o restricción de cuenta.
2. Revisar en Project Settings los valores actuales de Root Directory, Framework Preset, Install Command, Build Command y Output Directory, sin guardarlos ni modificarlos todavía.
3. Revisar el uso y límites del equipo Hobby en el panel de Vercel. No contratar ni activar servicios de pago como parte de esta revisión.
4. Si Vercel sigue mostrando únicamente `Resource provisioning failed`, conservar el ID del despliegue y solicitar aclaración al soporte oficial de Vercel.
5. Solo después de obtener evidencia, decidir si se requiere un cambio de configuración o un nuevo intento de Preview.
6. Mantener Preview separado de Producción; no aplicar migraciones de Neon ni habilitar el trabajador de IA durante el diagnóstico.

## Estado

Diagnóstico actualizado el 6 de diciembre de 2026. CI está verde para `ffbc72c1`, pero los cinco despliegues más recientes consultados siguen en `ERROR`; el último no ofrece eventos de compilación. La causa raíz sigue sin confirmarse. No se cambiaron ajustes ni variables, no se inició un despliegue manual y no se incurrió en gasto adicional.
