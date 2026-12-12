# Ledger de costes de modelos: estado de integración

## Qué se añadió
- `db/migrations/2026-12-13-model-cost-reservations.sql` formaliza el esquema de presupuestos por restaurante, tarjetas de tarifas y reservas idempotentes.
- `tests/model-cost-reservations.integration.sql` se ejecuta contra PostgreSQL 16 efímero en GitHub Actions.
- El flujo de CI aplica esa migración después de las migraciones existentes y ejecuta el test dentro de una transacción que termina con `ROLLBACK`.

## Qué valida el test PostgreSQL
- Relaciones del presupuesto con el restaurante y de la reserva con su presupuesto/tarifa.
- Unicidad de la clave idempotente por restaurante y presupuesto.
- Registro del coste real completo cuando supera el importe reservado.
- Conservación de una reserva en estado `unknown`, sin liberar su importe automáticamente.

## Límites conocidos
Este test valida el esquema y las invariantes contables directamente en PostgreSQL. **Todavía no es una prueba concurrente del repositorio JavaScript** `postgres-model-reservation-repository.mjs`, ni demuestra el comportamiento del proveedor de IA. Las pruebas del repositorio JS existentes usan un cliente simulado.

## Seguridad y despliegue
- La migración se ejecuta solamente en el servicio PostgreSQL desechable de GitHub Actions.
- No se ha aplicado a Neon ni a producción.
- No se han conectado rutas de agentes a este repositorio.
- No se ha habilitado ningún worker ni se ha hecho ninguna llamada facturable a un proveedor.
- Antes de conectar el repositorio real hacen falta pruebas concurrentes de varias conexiones PostgreSQL y confirmar un runtime/driver transaccional compatible con Vercel/Neon.
