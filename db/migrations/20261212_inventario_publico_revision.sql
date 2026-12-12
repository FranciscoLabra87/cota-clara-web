-- Revisión monotónica del inventario que se muestra en las páginas públicas.
-- Los triggers cubren también importaciones y cambios directos en D1.
CREATE TABLE IF NOT EXISTS inventario_publico_revision (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL
);
INSERT OR IGNORE INTO inventario_publico_revision (id, revision) VALUES (1, 0);

CREATE TRIGGER IF NOT EXISTS inventario_propiedades_insert
AFTER INSERT ON propiedades
WHEN NEW.estado = 'PUBLICADA' AND NEW.baja_en IS NULL
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedades_update
AFTER UPDATE ON propiedades
WHEN (OLD.estado = 'PUBLICADA' AND OLD.baja_en IS NULL)
  OR (NEW.estado = 'PUBLICADA' AND NEW.baja_en IS NULL)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedades_delete
AFTER DELETE ON propiedades
WHEN OLD.estado = 'PUBLICADA' AND OLD.baja_en IS NULL
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedad_fotos_insert
AFTER INSERT ON propiedad_fotos
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = NEW.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedad_fotos_update
AFTER UPDATE ON propiedad_fotos
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id IN (OLD.propiedad_id, NEW.propiedad_id) AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedad_fotos_delete
AFTER DELETE ON propiedad_fotos
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = OLD.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_tipologias_insert
AFTER INSERT ON tipologias
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = NEW.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_tipologias_update
AFTER UPDATE ON tipologias
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id IN (OLD.propiedad_id, NEW.propiedad_id) AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_tipologias_delete
AFTER DELETE ON tipologias
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = OLD.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_unidades_insert
AFTER INSERT ON unidades
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = NEW.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_unidades_update
AFTER UPDATE ON unidades
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id IN (OLD.propiedad_id, NEW.propiedad_id) AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_unidades_delete
AFTER DELETE ON unidades
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = OLD.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;
