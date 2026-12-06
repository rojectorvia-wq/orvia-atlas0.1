-- Supplier due alert schema acceptance; disposable PostgreSQL only.
BEGIN;
DO $$
DECLARE r UUID; a UUID;
BEGIN
  INSERT INTO restaurants(name) VALUES('ORVIA SUPPLIER ALERT TEST') RETURNING id INTO r;
  INSERT INTO operational_alerts(restaurant_id,rule_key,entity_type,entity_id,severity,title,message,dedupe_key)
  VALUES(r,'SUPPLIER_DUE','supplier_purchase',gen_random_uuid(),'critical',
    'Factura de proveedor vencida','Factura de prueba vencida','supplier-due:test')
  RETURNING id INTO a;
  IF NOT EXISTS (SELECT 1 FROM operational_alerts WHERE id=a AND restaurant_id=r AND rule_key='SUPPLIER_DUE') THEN
    RAISE EXCEPTION 'FAIL: supplier due alert was not stored';
  END IF;
END $$;
ROLLBACK;
