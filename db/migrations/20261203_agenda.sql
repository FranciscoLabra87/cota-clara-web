CREATE TABLE IF NOT EXISTS agenda_eventos (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  clave          TEXT UNIQUE,
  titulo         TEXT NOT NULL,
  fecha          TEXT NOT NULL,
  hora           TEXT NOT NULL,
  lugar          TEXT NOT NULL DEFAULT '',
  detalle        TEXT NOT NULL DEFAULT '',
  creado_por     INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_agenda_eventos_fecha ON agenda_eventos(fecha, hora, id);

INSERT OR IGNORE INTO agenda_eventos (clave, titulo, fecha, hora, lugar, detalle)
VALUES ('desayuno-don-claudio-20261209', 'Desayuno en Edificio Don Claudio', '2026-12-09', '10:00',
        'Goycolea 777, La Cisterna',
        'Desayuno con Valdivieso Brokers para conocer el proyecto y compartir con la comunidad. La inscripción se hace por el chat de soporte de JetBrokers. Cupos limitados.');
