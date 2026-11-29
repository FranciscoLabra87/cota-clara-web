-- Revisiones observadas al registrar acciones de difusión. Se conserva la
-- referencia histórica si la ficha o su autor se eliminan del panel.
CREATE TABLE IF NOT EXISTS gestion_difusion_revisiones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  propiedad_id INTEGER REFERENCES propiedades(id) ON DELETE SET NULL,
  propiedad_ref INTEGER NOT NULL,
  revision INTEGER NOT NULL CHECK(revision > 0),
  huella TEXT NOT NULL,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (propiedad_ref, revision)
);

CREATE TABLE IF NOT EXISTS gestion_difusion_eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  revision_id INTEGER NOT NULL REFERENCES gestion_difusion_revisiones(id) ON DELETE CASCADE,
  propiedad_ref INTEGER NOT NULL,
  actor_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  solicitud TEXT NOT NULL,
  intencion TEXT NOT NULL,
  canal TEXT NOT NULL CHECK(canal IN ('publica-propiedades','chilepropiedades','mercado-libre','facebook-marketplace')),
  modo TEXT NOT NULL CHECK(modo IN ('SIMULADO','MANUAL')),
  accion TEXT NOT NULL CHECK(accion IN ('publicar','actualizar','pausar','reactivar','retirar','registrar')),
  estado TEXT NOT NULL CHECK(estado IN ('ACTIVO','PAUSADO','RETIRADO')),
  url TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (solicitud, canal),
  CHECK (
    (modo = 'SIMULADO' AND canal <> 'facebook-marketplace' AND accion <> 'registrar' AND url IS NULL) OR
    (modo = 'MANUAL' AND canal = 'facebook-marketplace' AND accion = 'registrar' AND (estado = 'RETIRADO' OR url IS NOT NULL))
  )
);

CREATE INDEX IF NOT EXISTS idx_difusion_eventos_canal ON gestion_difusion_eventos(propiedad_ref, canal, id DESC);
CREATE INDEX IF NOT EXISTS idx_difusion_eventos_historial ON gestion_difusion_eventos(propiedad_ref, id DESC);
