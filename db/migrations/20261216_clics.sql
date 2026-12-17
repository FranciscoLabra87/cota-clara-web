-- Clics en los botones de contacto de las fichas (WhatsApp, llamar, solicitar
-- visita, compartir), para bases D1 que ya existen. db/schema.sql ya la
-- incluye para bases nuevas. Es seguro repetirla.
-- Aplicar antes de desplegar el código: el panel lee esta tabla.
CREATE TABLE IF NOT EXISTS propiedad_clics (
  propiedad_id INTEGER NOT NULL,
  dia          TEXT NOT NULL,
  accion       TEXT NOT NULL,
  total        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (propiedad_id, dia, accion),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_clics_dia ON propiedad_clics(dia);
