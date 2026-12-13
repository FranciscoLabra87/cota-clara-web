-- Tablero de marketing (/panel/marketing): lo que se trae de Meta y el origen
-- de las solicitudes del sitio. Todo se lee con la API de Graph, que no cobra.
--
-- Son tablas nuevas y un ADD COLUMN: no reconstruye ninguna tabla existente.
-- Aplicar a la D1 real ANTES de pushear el código que las nombra.

-- Formularios instantáneos de la Página. `propiedad_id` lo elige el equipo en
-- el tablero: es la ficha a cuyo CRM entran los contactos de ese formulario.
CREATE TABLE IF NOT EXISTS meta_formularios (
  id              TEXT PRIMARY KEY,               -- id del formulario en Meta
  nombre          TEXT NOT NULL DEFAULT '',
  estado          TEXT NOT NULL DEFAULT '',       -- ACTIVE, ARCHIVED, ...
  preguntas       TEXT NOT NULL DEFAULT '[]',     -- JSON [{clave, etiqueta, tipo}]
  introduccion    TEXT NOT NULL DEFAULT '',       -- lo que dice la primera pantalla
  contactos_meta  INTEGER NOT NULL DEFAULT 0,     -- leads_count que informa Meta
  propiedad_id    INTEGER,
  creado_en       TEXT,
  actualizado_en  TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE SET NULL
);

-- Cada persona que envió un formulario de Meta. Meta los guarda solo 90 días,
-- así que acá quedan para siempre. `interesado_id` es su tarjeta en el CRM.
CREATE TABLE IF NOT EXISTS meta_contactos (
  id              TEXT PRIMARY KEY,               -- id del lead en Meta
  formulario_id   TEXT NOT NULL,
  anuncio_id      TEXT,
  anuncio_nombre  TEXT NOT NULL DEFAULT '',
  campana_nombre  TEXT NOT NULL DEFAULT '',
  plataforma      TEXT NOT NULL DEFAULT '',       -- fb, ig
  organico        INTEGER NOT NULL DEFAULT 0,
  nombre          TEXT NOT NULL DEFAULT '',
  telefono        TEXT NOT NULL DEFAULT '',
  email           TEXT NOT NULL DEFAULT '',
  respuestas      TEXT NOT NULL DEFAULT '[]',     -- JSON [{pregunta, respuesta}]
  interesado_id   INTEGER UNIQUE,
  creado_en       TEXT NOT NULL,                  -- cuándo lo envió, UTC
  recibido_en     TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (interesado_id) REFERENCES crm_interesados(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_meta_contactos_creado ON meta_contactos(creado_en);
CREATE INDEX IF NOT EXISTS idx_meta_contactos_formulario ON meta_contactos(formulario_id, creado_en);

-- Los anuncios de la cuenta, con sus números acumulados de toda su vida.
CREATE TABLE IF NOT EXISTS meta_anuncios (
  id              TEXT PRIMARY KEY,
  nombre          TEXT NOT NULL DEFAULT '',
  estado          TEXT NOT NULL DEFAULT '',       -- effective_status de Meta
  campana_id      TEXT NOT NULL DEFAULT '',
  campana_nombre  TEXT NOT NULL DEFAULT '',
  objetivo        TEXT NOT NULL DEFAULT '',
  conjunto_nombre TEXT NOT NULL DEFAULT '',
  llamada_accion  TEXT NOT NULL DEFAULT '',       -- CALL_NOW, SIGN_UP, ...
  texto           TEXT NOT NULL DEFAULT '',
  formulario_id   TEXT,
  destino_url     TEXT NOT NULL DEFAULT '',
  moneda          TEXT NOT NULL DEFAULT '',
  gasto           REAL NOT NULL DEFAULT 0,
  impresiones     INTEGER NOT NULL DEFAULT 0,
  alcance         INTEGER NOT NULL DEFAULT 0,
  clics           INTEGER NOT NULL DEFAULT 0,
  clics_enlace    INTEGER NOT NULL DEFAULT 0,
  contactos       INTEGER NOT NULL DEFAULT 0,     -- formularios enviados
  llamadas        INTEGER NOT NULL DEFAULT 0,
  conversaciones  INTEGER NOT NULL DEFAULT 0,     -- mensajes iniciados
  creado_en       TEXT,
  actualizado_en  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seguidores por día, en hora de Chile. `seguidores` es la foto del día en que
-- se sincronizó; `nuevos` lo informa Instagram para sus últimos 30 días.
CREATE TABLE IF NOT EXISTS redes_seguidores (
  red        TEXT NOT NULL CHECK(red IN ('instagram','facebook')),
  dia        TEXT NOT NULL,
  seguidores INTEGER,
  seguidos   INTEGER,
  nuevos     INTEGER,
  PRIMARY KEY (red, dia)
);

-- Una sola fila: cuándo se sincronizó y cómo le fue a cada paso.
CREATE TABLE IF NOT EXISTS marketing_sincronizacion (
  id           INTEGER PRIMARY KEY CHECK(id = 1),
  ultima_en    TEXT,
  ultimo_ok_en TEXT,
  pasos        TEXT NOT NULL DEFAULT '[]'         -- JSON [{paso, ok, detalle}]
);

-- De dónde llegó la persona que llenó el formulario del sitio: utm_* del
-- anuncio, si vino con fbclid o gclid, y el sitio que la mandó.
ALTER TABLE solicitudes ADD COLUMN origen TEXT NOT NULL DEFAULT '';
