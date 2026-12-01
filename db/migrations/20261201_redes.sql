-- Registro de lo que se publicó en redes. Existe para una sola razón: que no
-- se publique dos veces lo mismo. `media_publish` de Meta no es idempotente,
-- así que la fila se escribe en 'publicando' ANTES de llamar, con el id del
-- contenedor cuando lo hay. Si el Worker muere en medio, el reintento
-- encuentra la fila y pregunta por ese contenedor en vez de republicar.
--
-- Aplicar a la D1 real ANTES de pushear el código que la nombra.

CREATE TABLE IF NOT EXISTS redes_publicaciones (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  propiedad_id INTEGER NOT NULL,
  red          TEXT NOT NULL CHECK(red IN ('instagram','facebook')),
  estado       TEXT NOT NULL DEFAULT 'publicando'
               CHECK(estado IN ('publicando','publicada','error')),
  tono         TEXT NOT NULL DEFAULT '',
  texto        TEXT NOT NULL,                  -- lo que se mandó, tal cual
  fotos        TEXT NOT NULL DEFAULT '[]',     -- JSON con las URLs enviadas
  post_id      TEXT,                           -- id del post en Meta
  contenedor   TEXT,                           -- contenedor de Instagram
  error        TEXT,
  usuario_id   INTEGER,                        -- quién la mandó
  creada_en    TEXT NOT NULL DEFAULT (datetime('now')),
  publicada_en TEXT,
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_redes_publicaciones_propiedad
  ON redes_publicaciones(propiedad_id, red, estado);
