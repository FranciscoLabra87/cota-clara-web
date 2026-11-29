-- Agenda editorial local. Los estados describen ensayos de Cota Clara.
CREATE TABLE IF NOT EXISTS gestion_meta_contenidos (
  id TEXT PRIMARY KEY NOT NULL,
  propiedad_id INTEGER REFERENCES propiedades(id) ON DELETE SET NULL,
  autor_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  titulo TEXT NOT NULL,
  texto TEXT NOT NULL DEFAULT '',
  formato TEXT NOT NULL CHECK(formato IN ('texto','enlace','foto','carrusel')),
  enlace TEXT,
  revision INTEGER NOT NULL DEFAULT 1 CHECK(revision > 0),
  solicitud_hash TEXT NOT NULL CHECK(length(solicitud_hash) = 64),
  mutacion_id TEXT NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  actualizado_en TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_gestion_meta_contenidos_actualizado
  ON gestion_meta_contenidos(actualizado_en DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_gestion_meta_contenidos_propiedad
  ON gestion_meta_contenidos(propiedad_id, actualizado_en DESC);

CREATE TABLE IF NOT EXISTS gestion_meta_fotos (
  contenido_id TEXT NOT NULL REFERENCES gestion_meta_contenidos(id) ON DELETE CASCADE,
  foto_id INTEGER REFERENCES propiedad_fotos(id) ON DELETE SET NULL,
  orden INTEGER NOT NULL CHECK(orden >= 0),
  PRIMARY KEY (contenido_id, orden),
  UNIQUE (contenido_id, foto_id)
);
CREATE INDEX IF NOT EXISTS idx_gestion_meta_fotos_foto ON gestion_meta_fotos(foto_id);

CREATE TABLE IF NOT EXISTS gestion_meta_destinos (
  contenido_id TEXT NOT NULL REFERENCES gestion_meta_contenidos(id) ON DELETE CASCADE,
  plataforma TEXT NOT NULL CHECK(plataforma IN ('facebook','instagram')),
  estado TEXT NOT NULL DEFAULT 'BORRADOR'
    CHECK(estado IN ('BORRADOR','PROGRAMADA','CANCELADA','ENSAYADA','REQUIERE_REVISION')),
  programada_utc TEXT,
  zona_horaria TEXT CHECK(zona_horaria IN ('America/Santiago')),
  ensayada_en TEXT,
  motivo_revision TEXT,
  PRIMARY KEY (contenido_id, plataforma),
  CHECK((programada_utc IS NULL) = (zona_horaria IS NULL)),
  CHECK(estado NOT IN ('PROGRAMADA','CANCELADA','REQUIERE_REVISION') OR programada_utc IS NOT NULL),
  CHECK((estado = 'ENSAYADA') = (ensayada_en IS NOT NULL)),
  CHECK((estado = 'REQUIERE_REVISION') = (motivo_revision IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_gestion_meta_destinos_agenda
  ON gestion_meta_destinos(estado, programada_utc, contenido_id, plataforma);
