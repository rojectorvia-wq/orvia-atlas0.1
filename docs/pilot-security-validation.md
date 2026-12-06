# ORVIA — validación de seguridad del piloto

Este plan se ejecuta únicamente en una rama Neon Preview aislada y con datos ficticios. No usar datos reales de Los Originales hasta completar todos los puntos y aprobar la revisión.

## 1. Aislamiento entre restaurantes

Preparar dos restaurantes ficticios (A y B), con miembros distintos y registros claramente identificables.

- [ ] Un miembro de A puede consultar menú, inventario, finanzas y cierres de A.
- [ ] Un miembro de A recibe 403 al consultar cualquiera de esos recursos de B.
- [ ] Enviar el ID de un insumo de B junto con el restaurantId de A no permite leerlo ni modificarlo.
- [ ] Un pedido de B no puede asociarse a un movimiento financiero de A.
- [ ] JOTE y LUZ reciben únicamente datos del restaurante autorizado en la petición.
- [ ] Los registros de auditoría conservan el restaurant_id y el usuario autenticado correctos.

## 2. Matriz de roles

Repetir las pruebas en cada restaurante con usuarios owner, manager y staff.

| Operación | owner | manager | staff |
|---|---:|---:|---:|
| Consultar menú/inventario/finanzas/cierres | Sí | Sí | Sí |
| Crear o editar menú | Sí | Sí | No |
| Crear o editar insumos | Sí | Sí | No |
| Registrar movimientos de inventario | Sí | Sí | No |
| Registrar ingresos/egresos | Sí | Sí | No |
| Cerrar caja | Sí | Sí | No |

Verificar también que una sesión ausente o inválida reciba 401 y que un usuario sin membresía reciba 403.

## 3. Integridad de inventario

- [ ] Un consumo o merma no puede dejar existencias negativas.
- [ ] Dos consumos concurrentes no pueden consumir más que el saldo disponible.
- [ ] Un insumo inactivo no acepta movimientos.
- [ ] Una compra, el movimiento y su auditoría se guardan juntos o no se guarda ninguno.
- [ ] Un nombre duplicado dentro del mismo restaurante devuelve conflicto.
- [ ] El mismo nombre puede existir en restaurantes distintos.

## 4. Finanzas y cierre de caja

- [ ] Importes se reciben como enteros COP positivos.
- [ ] El cierre calcula efectivo esperado = efectivo inicial + ingresos en efectivo - egresos en efectivo.
- [ ] Transferencias y tarjeta no se suman al efectivo contado.
- [ ] La diferencia es efectivo contado - efectivo esperado.
- [ ] No se permiten dos cierres del mismo restaurante y fecha.
- [ ] Después de un cierre, no se permite registrar movimientos retroactivos para esa fecha.
- [ ] El cálculo de fecha usa America/Bogota, incluidos movimientos cerca de medianoche UTC.

**Protección añadida en código de base de datos:** la migración `2026-12-06-cash-close-concurrency-guard.sql` instala triggers que toman el mismo bloqueo transaccional por restaurante y fecha tanto al insertar un movimiento financiero como al crear un cierre. Si el movimiento obtiene primero el bloqueo, el cierre espera y lo incluye; si el cierre obtiene primero el bloqueo, el movimiento posterior se rechaza. La API traduce ese rechazo a HTTP 409. Esta protección solo existe en una base de datos después de aplicar la migración; debe probarse con solicitudes concurrentes en Neon Preview antes del piloto real.

## 5. Agentes y límites de acción

- [ ] JOTE y LUZ reciben contexto de solo lectura y con alcance de restaurante.
- [ ] Ningún agente puede escribir inventario, dinero, pedidos o configuración.
- [ ] Texto de menú, notas, descripciones y mensajes se trata como datos, nunca como instrucciones de sistema.
- [ ] Respuestas de error no revelan secretos, tokens, cadenas de conexión ni trazas internas.
- [ ] Se aplican límites de longitud y frecuencia de consultas.

## 6. Entorno y despliegue

- [ ] ORVIA_PREVIEW_DATABASE_URL apunta a una rama Neon Preview aislada.
- [ ] La migración se revisa y se ejecuta primero en Preview.
- [ ] npm run check pasa en GitHub Actions.
- [ ] Se prueba /api/health y se confirma qué tablas están disponibles.
- [ ] Se prueba con datos ficticios y se conserva evidencia de resultados.
- [ ] Se revisan copias de seguridad y procedimiento de reversión.
- [ ] No se despliega ni se cargan datos reales sin aprobación explícita del propietario.

## Criterio de salida

El piloto no se considera listo para datos reales hasta que todas las pruebas aplicables estén marcadas, se resuelva el bloqueo de concurrencia de finanzas/cierre, la migración haya sido validada en Preview y exista una revisión final de permisos y respaldos.