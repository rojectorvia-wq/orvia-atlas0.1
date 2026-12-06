# Diagnóstico de despliegues Preview de ORVIA

Fecha de revisión: 2026-12-06

## Estado observado

- Proyecto Vercel: `orvia-portal-unificado`.
- Repositorio conectado: `rojectorvia-wq/orvia-atlas0.1`.
- Rama de trabajo: `feat/los-originales-pilot-foundation`.
- El despliegue Preview del commit `b1d2864dc5fe5d93ce5dec446920eb916d75480a` terminó en `ERROR`.
- Mensaje de Vercel: `BUILD_FAILED: Resource provisioning failed`.
- La misma clase de error aparece en varios despliegues Preview consecutivos de esta rama, incluidos los commits `72bc46990a37e44272a61ce159d14f16ce974871` y `24af5690dfecec272b2f1377d8ed7bbda8ac313e`.
- La consulta de eventos de build no devolvió registros para esos despliegues. Por tanto, no hay evidencia suficiente para atribuir el fallo a un archivo, dependencia o comando del proyecto.
- El despliegue de Production existente `dpl_2XvcjVG1w6Uw19dksPgzMku6Uupg`, procedente de `main`, permanece en estado `READY`.
- La configuración consultada muestra `framework: null` y Node.js `24.x`. No se cambió ninguna configuración.

## Validación de código

El workflow de GitHub Actions `ORVIA Preview checks` para el commit `b1d2864dc5fe5d93ce5dec446920eb916d75480a` terminó con `success`. Esto valida los chequeos definidos en ese workflow, pero no sustituye una compilación/despliegue real en Vercel.

## Diagnóstico prudente

El mensaje disponible apunta a un fallo de provisión de recursos de Vercel, pero los eventos de build vacíos impiden confirmar la causa raíz. No debe asumirse que el código de ORVIA está causando el error, ni que cambiar el framework, Node.js o los comandos de build lo resolverá.

## Próximos pasos seguros

1. Abrir el despliegue fallido en Vercel y revisar la sección de Build Logs/Events y cualquier aviso de límites o disponibilidad de recursos.
2. Comparar la configuración del proyecto con el despliegue de Production que está en estado READY, sin modificarla todavía.
3. Si Vercel no muestra logs, recopilar el ID del despliegue y el mensaje exacto para soporte de Vercel.
4. Después de identificar una causa concreta, hacer un único cambio controlado y probarlo en Preview.
5. Mantener las migraciones de Neon sin ejecutar y no promover este Preview a Production hasta que pase las pruebas.

## Restricciones

- No se modificó la configuración del proyecto Vercel.
- No se reintentaron ni promovieron despliegues.
- No se ejecutaron migraciones ni se modificó Neon.
- No se publicaron secretos, variables de entorno ni credenciales.
