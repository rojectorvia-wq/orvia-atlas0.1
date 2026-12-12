# Pruebas de aislamiento entre restaurantes

ORVIA debe mantener separados los datos de cada negocio. Este procedimiento comprueba restricciones de PostgreSQL con dos restaurantes ficticios.

## Reglas de seguridad

- Usar exclusivamente una base PostgreSQL local y desechable.
- No usar la URL de producción, la rama Neon de Los Originales ni una base con datos reales.
- No guardar la URL ni credenciales en el repositorio.
- El script de integración inserta datos ficticios dentro de una transacción y termina con `ROLLBACK`.

## Preparación y ejecución

Desde la raíz del repositorio, configura temporalmente `ORVIA_TEST_DATABASE_URL` con la URL de una base local desechable. Después ejecuta:

```bash
psql "$ORVIA_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f db/schema.sql \
  -f db/migrations/2026-12-05-los-originales-pilot-foundation.sql \
  -f tests/tenant-isolation.integration.sql
```

El resultado esperado incluye el aviso:

```
PASS: two restaurants remain separately scoped; same-tenant references work; cross-tenant references are rejected.
```

El script verifica que:
- Cada restaurante conserve su propio pedido.
- Una referencia de inventario al artículo de otro restaurante sea rechazada.
- Una transacción financiera de un restaurante no pueda referenciar un pedido del otro.
- Las referencias válidas dentro del mismo restaurante sean aceptadas.

## Alcance y límites

`tests/tenant-isolation.test.mjs` comprueba estáticamente que las rutas API incluyan filtros y controles de membresía. El script SQL comprueba las claves foráneas compuestas en PostgreSQL.

Estas pruebas no sustituyen una prueba HTTP autenticada con dos usuarios reales de prueba. Tampoco activan Row-Level Security (RLS). No aplicar las migraciones en Neon ni conectar Los Originales hasta completar una revisión separada de configuración y permisos.
