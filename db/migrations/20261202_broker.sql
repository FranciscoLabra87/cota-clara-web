-- Tercer rol: BROKER, el corredor externo que promociona nuestras propiedades.
--
--   Local:  npx wrangler d1 execute cota-clara-db --local --persist-to .wrangler/state --file=db/migrations/20261202_broker.sql
--   Remoto: npx wrangler d1 execute cota-clara-db --remote --file=db/migrations/20261202_broker.sql
--
-- Dos cambios:
--   1. `usuarios.rol` pasa a aceptar 'BROKER' junto a 'ADMIN' y 'EDITOR', y la
--      tabla gana `codigo_broker`: el código que lleva su enlace de difusión
--      (/propiedades/<slug>?b=CODIGO). Es único entre los que lo tienen.
--   2. `solicitudes.broker_id` guarda qué broker trajo esa solicitud, que es
--      lo único que él ve en el panel.
--
-- ORDEN: aplicar DESPUÉS de 20261201_redes.sql, que crea redes_publicaciones:
-- esta migración copia esa tabla por nombre y sin ella falla.
--
-- ANTES DE CORRERLA EN PRODUCCIÓN: sacar un respaldo con
--   npx wrangler d1 export cota-clara-db --remote --output respaldo.sql
-- D1 además tiene Time Travel (30 días) para volver atrás.
--
-- == Por qué es tan larga ==
--
-- Mismo problema que 20261130_comercial.sql: SQLite no sabe cambiar un CHECK
-- con ALTER TABLE, hay que reconstruir la tabla, y `DROP TABLE usuarios` con
-- las claves foráneas activas hace un DELETE implícito que dispara las ocho
-- hijas: se lleva las sesiones (ON DELETE CASCADE) y deja sin autor la
-- bitácora, el Drive, el CRM, las tareas, las respuestas a solicitudes y las
-- publicaciones de redes (ON DELETE SET NULL). `PRAGMA foreign_keys = OFF` es
-- un no-op dentro del lote de D1 y `defer_foreign_keys` solo aplaza la
-- revisión, así que las hijas se copian antes y se devuelven después.
--
-- Las copias `copia_*` quedan a propósito: si el lote se corta a medio camino,
-- los datos siguen ahí. Se borran aparte, después de verificar, con
-- db/migrations/20261202_broker_limpieza.sql.
--
-- == Verificar después ==
--
--   SELECT (SELECT count(*) FROM usuarios)             AS usuarios,
--          (SELECT count(*) FROM sesiones)             AS sesiones,
--          (SELECT count(*) FROM log_eventos)          AS log,
--          (SELECT count(*) FROM drive_archivos)       AS drive,
--          (SELECT count(*) FROM crm_interesados)      AS interesados,
--          (SELECT count(*) FROM crm_actividades)      AS actividades,
--          (SELECT count(*) FROM tareas)               AS tareas,
--          (SELECT count(*) FROM solicitudes)          AS solicitudes,
--          (SELECT count(*) FROM redes_publicaciones)  AS redes;
--   SELECT count(*) AS con_autor FROM log_eventos WHERE usuario_id IS NOT NULL;
--   PRAGMA foreign_key_check;

PRAGMA defer_foreign_keys = true;

-- 1. La columna nueva de solicitudes, antes de la copia, para que la copia la lleve.
ALTER TABLE solicitudes ADD COLUMN broker_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;

-- 2. Respaldo de todo lo que cuelga de usuarios, dentro de la misma base.
CREATE TABLE copia_sesiones            AS SELECT * FROM sesiones;
CREATE TABLE copia_log_eventos         AS SELECT * FROM log_eventos;
CREATE TABLE copia_drive_archivos      AS SELECT * FROM drive_archivos;
CREATE TABLE copia_crm_interesados     AS SELECT * FROM crm_interesados;
CREATE TABLE copia_crm_actividades     AS SELECT * FROM crm_actividades;
CREATE TABLE copia_tareas              AS SELECT * FROM tareas;
CREATE TABLE copia_solicitudes         AS SELECT * FROM solicitudes;
CREATE TABLE copia_redes_publicaciones AS SELECT * FROM redes_publicaciones;

-- 3. La tabla nueva: igual a la vieja salvo el CHECK y la columna del código.
CREATE TABLE usuarios_nueva (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  rut_norm          TEXT NOT NULL UNIQUE,
  nombre            TEXT NOT NULL,
  email             TEXT,
  rol               TEXT NOT NULL CHECK(rol IN ('ADMIN','EDITOR','BROKER')),
  password_hash     TEXT NOT NULL,
  password_salt     TEXT NOT NULL,
  password_temporal INTEGER NOT NULL DEFAULT 1,
  intentos_fallidos INTEGER NOT NULL DEFAULT 0,
  bloqueado_hasta   TEXT,
  ultimo_login      TEXT,
  activo            INTEGER NOT NULL DEFAULT 1,
  creado_en         TEXT NOT NULL DEFAULT (datetime('now')),
  codigo_broker     TEXT
);

INSERT INTO usuarios_nueva (
  id, rut_norm, nombre, email, rol, password_hash, password_salt, password_temporal,
  intentos_fallidos, bloqueado_hasta, ultimo_login, activo, creado_en, codigo_broker
)
SELECT id, rut_norm, nombre, email, rol, password_hash, password_salt, password_temporal,
       intentos_fallidos, bloqueado_hasta, ultimo_login, activo, creado_en, NULL
FROM usuarios;

DROP TABLE usuarios;
ALTER TABLE usuarios_nueva RENAME TO usuarios;

-- Único solo entre los que tienen código: las cuentas del equipo lo dejan en NULL.
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_codigo_broker
  ON usuarios(codigo_broker) WHERE codigo_broker IS NOT NULL;

-- 4. Devolver las hijas tal como estaban.
DELETE FROM sesiones;
INSERT INTO sesiones SELECT * FROM copia_sesiones;
DELETE FROM log_eventos;
INSERT INTO log_eventos SELECT * FROM copia_log_eventos;
DELETE FROM drive_archivos;
INSERT INTO drive_archivos SELECT * FROM copia_drive_archivos;
DELETE FROM crm_interesados;
INSERT INTO crm_interesados SELECT * FROM copia_crm_interesados;
DELETE FROM crm_actividades;
INSERT INTO crm_actividades SELECT * FROM copia_crm_actividades;
DELETE FROM tareas;
INSERT INTO tareas SELECT * FROM copia_tareas;
DELETE FROM solicitudes;
INSERT INTO solicitudes SELECT * FROM copia_solicitudes;
DELETE FROM redes_publicaciones;
INSERT INTO redes_publicaciones SELECT * FROM copia_redes_publicaciones;

CREATE INDEX IF NOT EXISTS idx_solicitudes_broker ON solicitudes(broker_id, creada_en);
