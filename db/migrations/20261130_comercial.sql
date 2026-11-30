-- Tercera línea de trabajo: Comercial.
--
--   Local:  npx wrangler d1 execute cota-clara-db --local --persist-to .wrangler/state --file=db/migrations/20261130_comercial.sql
--   Remoto: npx wrangler d1 execute cota-clara-db --remote --file=db/migrations/20261130_comercial.sql
--
-- `condicion` pasa a aceptar 'comercial' junto a 'nuevo' (Proyectos de
-- inversión) y 'usado' (Retail): es el eje de los segmentos, uno por página
-- pública. `tipo` pasa a aceptar los tipos comerciales.
--
-- ORDEN: aplicar DESPUÉS de 20261130_baja_propiedad.sql. La copia nombra
-- `baja_en`; sin esa columna esta migración falla.
--
-- ANTES DE CORRERLA EN PRODUCCIÓN: sacar un respaldo con
--   npx wrangler d1 export cota-clara-db --remote --output respaldo.sql
-- D1 además tiene Time Travel (30 días) para volver atrás.
--
-- == Por qué es tan larga ==
--
-- SQLite no sabe cambiar un CHECK con ALTER TABLE: hay que reconstruir la
-- tabla (tabla nueva, copiar, borrar la vieja, renombrar). El problema es que
-- `DROP TABLE propiedades`, con las claves foráneas activas, hace un DELETE
-- implícito que dispara los ON DELETE CASCADE de las hijas y se lleva fotos,
-- visitas, fichas, CRM, tipologías y unidades. `PRAGMA defer_foreign_keys` no
-- lo evita (solo aplaza la revisión) y `PRAGMA foreign_keys = OFF` es un no-op
-- dentro del lote en que D1 corre el archivo. Las dos cosas se probaron contra
-- la base local: las 348 fotos desaparecieron.
--
-- Así que las hijas se copian antes y se devuelven después. Las copias
-- `copia_*` quedan en la base a propósito: si el lote se corta a medio camino,
-- los datos siguen ahí. Se borran aparte, después de verificar, con
-- db/migrations/20261130_comercial_limpieza.sql.
--
-- `tareas` no se borra en cascada (ON DELETE SET NULL), pero sus filas quedan
-- sin el enlace a la propiedad y al interesado, así que también se rehace.
--
-- La copia de `propiedades` nombra cada columna en vez de usar SELECT *: el
-- orden de columnas difiere entre la base local y la de producción, porque
-- cada ALTER TABLE las fue agregando al final en distinto momento.
--
-- `disponibilidad_confirmada_en` y `entrega_estimada` existen en las dos bases,
-- están vacías y no las lee ningún código. Se conservan tal cual.
--
-- == Verificar después ==
--
--   SELECT (SELECT count(*) FROM propiedades)      AS props,
--          (SELECT count(*) FROM propiedad_fotos)  AS fotos,
--          (SELECT count(*) FROM propiedad_visitas) AS visitas,
--          (SELECT count(*) FROM crm_interesados)  AS interesados,
--          (SELECT count(*) FROM crm_actividades)  AS actividades,
--          (SELECT count(*) FROM tareas)           AS tareas,
--          (SELECT count(*) FROM tipologias)       AS tipologias,
--          (SELECT count(*) FROM unidades)         AS unidades;
--   PRAGMA foreign_key_check;

PRAGMA defer_foreign_keys = true;

-- 1. Respaldo de todo lo que cuelga de propiedades, dentro de la misma base.
CREATE TABLE copia_propiedad_fotos   AS SELECT * FROM propiedad_fotos;
CREATE TABLE copia_propiedad_visitas AS SELECT * FROM propiedad_visitas;
CREATE TABLE copia_propiedad_ficha   AS SELECT * FROM propiedad_ficha;
CREATE TABLE copia_crm_interesados   AS SELECT * FROM crm_interesados;
CREATE TABLE copia_crm_actividades   AS SELECT * FROM crm_actividades;
CREATE TABLE copia_tipologias        AS SELECT * FROM tipologias;
CREATE TABLE copia_unidades          AS SELECT * FROM unidades;
CREATE TABLE copia_tareas            AS SELECT * FROM tareas;

-- 2. La tabla nueva, igual a la vieja salvo los dos CHECK.
CREATE TABLE propiedades_nueva (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  slug             TEXT NOT NULL UNIQUE,
  titulo           TEXT NOT NULL DEFAULT '',
  -- Los tipos comerciales van todos de una: cambiar este CHECK obliga a
  -- repetir toda esta operación.
  tipo             TEXT NOT NULL CHECK(tipo IN ('departamento','casa','oficina','local','kiosko','bodega','galpon','terreno')),
  operacion        TEXT NOT NULL CHECK(operacion IN ('venta','arriendo')),
  comuna           TEXT NOT NULL,
  sector           TEXT NOT NULL DEFAULT '',
  latitud          REAL,
  longitud         REAL,
  precio_valor     INTEGER NOT NULL,
  precio_moneda    TEXT NOT NULL CHECK(precio_moneda IN ('UF','CLP')),
  precio_periodo   TEXT,                                  -- 'mes' en arriendo
  dormitorios      INTEGER NOT NULL DEFAULT 0,
  banos            INTEGER NOT NULL DEFAULT 0,
  estacionamientos INTEGER NOT NULL DEFAULT 0,
  bodegas          INTEGER NOT NULL DEFAULT 0,
  superficie_util  INTEGER NOT NULL DEFAULT 0,
  superficie_total INTEGER NOT NULL DEFAULT 0,
  terreno          INTEGER,
  frente           REAL,
  fondo            REAL,
  piso             INTEGER,
  orientacion      TEXT NOT NULL DEFAULT '',
  anio             INTEGER NOT NULL DEFAULT 0,
  gastos_comunes   INTEGER,
  etiquetas        TEXT NOT NULL DEFAULT '[]',            -- JSON
  resumen          TEXT NOT NULL DEFAULT '',
  descripcion      TEXT NOT NULL DEFAULT '[]',            -- JSON, un párrafo por elemento
  caracteristicas  TEXT NOT NULL DEFAULT '[]',            -- JSON
  destacada        INTEGER NOT NULL DEFAULT 0,
  publicada        TEXT NOT NULL,                         -- fecha YYYY-MM-DD
  estado           TEXT NOT NULL DEFAULT 'BORRADOR' CHECK(estado IN ('BORRADOR','PUBLICADA')),
  baja_en          TEXT,
  -- nuevo = Proyectos de inversión, usado = Retail, comercial = Comercial.
  -- Cada segmento tiene su página pública.
  condicion        TEXT NOT NULL DEFAULT 'usado' CHECK(condicion IN ('nuevo','usado','comercial')),
  video_clave      TEXT,
  disponibilidad_confirmada_en TEXT,
  entrega_estimada TEXT,
  ilustracion_seed INTEGER NOT NULL DEFAULT 1,
  ilustracion_tono TEXT NOT NULL DEFAULT 'dia' CHECK(ilustracion_tono IN ('dia','atardecer')),
  creado_en        TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en   TEXT NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO propiedades_nueva (
  id, slug, titulo, tipo, operacion, comuna, sector, latitud, longitud,
  precio_valor, precio_moneda, precio_periodo, dormitorios, banos,
  estacionamientos, bodegas, superficie_util, superficie_total, terreno,
  frente, fondo, piso, orientacion, anio, gastos_comunes, etiquetas, resumen,
  descripcion, caracteristicas, destacada, publicada, estado, baja_en,
  condicion, video_clave, disponibilidad_confirmada_en, entrega_estimada,
  ilustracion_seed, ilustracion_tono, creado_en, actualizado_en
)
SELECT
  id, slug, titulo, tipo, operacion, comuna, sector, latitud, longitud,
  precio_valor, precio_moneda, precio_periodo, dormitorios, banos,
  estacionamientos, bodegas, superficie_util, superficie_total, terreno,
  frente, fondo, piso, orientacion, anio, gastos_comunes, etiquetas, resumen,
  descripcion, caracteristicas, destacada, publicada, estado, baja_en,
  condicion, video_clave, disponibilidad_confirmada_en, entrega_estimada,
  ilustracion_seed, ilustracion_tono, creado_en, actualizado_en
FROM propiedades;

DROP TABLE propiedades;

ALTER TABLE propiedades_nueva RENAME TO propiedades;

-- 3. Devolver las hijas. Primero las que otras referencian: crm_interesados
-- antes de crm_actividades y de tareas, tipologias antes de unidades.
DELETE FROM tareas;
INSERT INTO propiedad_fotos   SELECT * FROM copia_propiedad_fotos;
INSERT INTO propiedad_visitas SELECT * FROM copia_propiedad_visitas;
INSERT INTO propiedad_ficha   SELECT * FROM copia_propiedad_ficha;
INSERT INTO crm_interesados   SELECT * FROM copia_crm_interesados;
INSERT INTO crm_actividades   SELECT * FROM copia_crm_actividades;
INSERT INTO tipologias        SELECT * FROM copia_tipologias;
INSERT INTO unidades          SELECT * FROM copia_unidades;
INSERT INTO tareas            SELECT * FROM copia_tareas;

-- 4. Los índices de la tabla, que se fueron con ella.
CREATE INDEX IF NOT EXISTS idx_propiedades_estado ON propiedades(estado, publicada DESC);
CREATE INDEX IF NOT EXISTS idx_propiedades_destacada ON propiedades(estado, destacada);
CREATE INDEX IF NOT EXISTS idx_propiedades_condicion ON propiedades(estado, condicion, publicada DESC);
