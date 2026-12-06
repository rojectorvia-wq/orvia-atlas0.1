# ORVIA — diseño del flujo de pedido, pago e inventario

## Objetivo

Preparar el flujo común para Los Originales y futuros restaurantes: pedido detallado → pago → consumo de receta → actualización de caja → contexto de LUZ/LUCY.

## Estado

Se añadió una migración aditiva de estructura. **No se ha aplicado a Neon ni a producción. La migración de enlace contable también permanece pendiente.** Se incorporó la API y la función atómica en el branch, pero aún no se han validado contra una rama Neon Preview ni habilitado para el piloto.

## Implementación en curso

- La creación estructurada de pedidos acepta IDs de menú y cantidades; el servidor calcula los precios y el total desde el menú vigente, guarda las líneas y audita el evento en una transacción.
- Los pedidos estructurados usan clave de idempotencia; un reintento equivalente devuelve el pedido existente y una clave reutilizada con contenido distinto se rechaza.
- `api/recipes.js` permite al propietario o encargado definir ingredientes y cantidades por producto, validando que menú e insumos pertenezcan al mismo restaurante; cada reemplazo de receta y su auditoría se guardan en una sola sentencia.
- `api/order-payment.js` llama a una función PostgreSQL que captura el pago, valida saldo, registra el ingreso enlazado, actualiza el estado y, al completar el pago, descuenta recetas e inventario de forma atómica.
- Los pagos parciales no consumen inventario. Un fallo por falta de stock revierte el pago y el ingreso de ese intento.
- Solo owner/manager puede confirmar pagos. El cierre de caja bloquea la misma fila del restaurante para serializarse con el cobro.

## Modelo incorporado

- `order_lines`: líneas del pedido con nombre, cantidad, precio y total capturados al vender. El nombre y precio son una fotografía histórica, para que un cambio posterior del menú no reescriba ventas antiguas.
- `recipes` y `recipe_ingredients`: receta por producto del menú y cantidades necesarias por unidad vendida.
- `order_payments`: uno o varios pagos por pedido, con método y clave de idempotencia por restaurante.
- `financial_transactions.order_payment_id`: vínculo único entre un pago capturado y su ingreso contable. La base impide enlazar el mismo pago a dos ingresos o cruzar pagos entre restaurantes.
- `orders.idempotency_key`: permite que la futura API reconozca reintentos de creación.
- `inventory_movements.source_order_id`: relaciona consumos con el pedido que los originó. Un índice único impide registrar dos consumos del mismo insumo para el mismo pedido.

Las claves foráneas compuestas impiden enlazar líneas, recetas, pagos o consumos con registros de otro restaurante.

## Reglas obligatorias para la futura API

1. Autenticar y comprobar membresía del restaurante antes de consultar o escribir.
2. Crear el pedido, sus líneas y el evento de auditoría en una transacción.
3. Recalcular el total en servidor a partir de los precios vigentes del menú; nunca confiar en el total enviado por el navegador.
4. Registrar pagos con clave de idempotencia. Un reintento con la misma clave debe devolver el resultado existente, no sumar otro pago.
5. Bloquear el pedido y las existencias afectadas durante el cobro/consumo, comprobar stock suficiente y calcular las cantidades desde recetas activas.
6. Insertar movimientos de consumo y actualizar existencias dentro de la misma transacción. Si falta un ingrediente o falla cualquier paso, revertir todo.
7. No marcar el pedido como pagado hasta verificar que el acumulado de pagos coincide con el importe debido. Los pagos parciales deben permanecer como parciales.
8. No crear un ingreso financiero duplicado: cada pago confirmado debe tener una relación única y auditable con el movimiento financiero correspondiente.
9. Registrar caja por medio de pago; no tratar transferencias o tarjeta como efectivo.
10. Los agentes LUZ y LUCY solo reciben datos autorizados de lectura. No pueden confirmar pagos ni alterar inventario.

## Validación automatizada

`tests/order-fulfillment.integration.sql` comprueba en PostgreSQL desechable las relaciones por restaurante y el bloqueo de consumos duplicados. La prueba también verifica que cada pago pueda generar como máximo un ingreso contable y que ese vínculo respete el restaurante. No sustituye las pruebas HTTP autenticadas ni la validación de concurrencia de la API.

## Siguiente trabajo

Ejecutar y revisar la nueva suite CI; añadir pruebas de concurrencia y del comportamiento de cierre de caja; después validar en Neon Preview aislado y conectar la interfaz del punto de venta.
