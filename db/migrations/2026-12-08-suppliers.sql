-- ORVIA: directorio de proveedores por restaurante.
-- Aplicar solo en una base Preview aislada después de las migraciones del piloto.
BEGIN;
CREATE TABLE IF NOT EXISTS suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  contact_name TEXT NOT NULL DEFAULT '' CHECK (char_length(contact_name) <= 100),
  phone TEXT NOT NULL DEFAULT '' CHECK (char_length(phone) <= 30),
  email TEXT NOT NULL DEFAULT '' CHECK (char_length(email) <= 254),
  notes TEXT NOT NULL DEFAULT '' CHECK (char_length(notes) <= 500),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, id),
  UNIQUE (restaurant_id, name)
);
CREATE INDEX IF NOT EXISTS suppliers_restaurant_active_name_idx
  ON suppliers (restaurant_id, is_active, name);
COMMIT;
