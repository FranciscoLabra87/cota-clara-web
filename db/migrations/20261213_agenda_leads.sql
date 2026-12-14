-- Agenda de leads (/panel/leads): los interesados que llegan por fuera del
-- sitio, como los chats del Marketplace, con lo que contestaron, qué hacer y
-- cuándo volver a contactarlos.
--
-- Es una tabla nueva: no reconstruye ninguna existente. Sin CHECK a propósito:
-- estado y canal se validan en agenda-leads.ts, así sumar uno no obliga a
-- reconstruir la tabla. Aplicar a la D1 real ANTES de pushear el código.
CREATE TABLE IF NOT EXISTS agenda_leads (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre         TEXT NOT NULL,
  telefono       TEXT NOT NULL DEFAULT '',
  email          TEXT NOT NULL DEFAULT '',
  canal          TEXT NOT NULL DEFAULT 'marketplace',
  aviso          TEXT NOT NULL DEFAULT '',
  propiedad_id   INTEGER,
  interesado_id  INTEGER,
  respuestas     TEXT NOT NULL DEFAULT '',
  nota           TEXT NOT NULL DEFAULT '',
  estado         TEXT NOT NULL DEFAULT 'pendiente',
  proximo        TEXT,
  responsable_id INTEGER,
  creado_por     INTEGER,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE SET NULL,
  FOREIGN KEY (interesado_id) REFERENCES crm_interesados(id) ON DELETE SET NULL,
  FOREIGN KEY (responsable_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_agenda_leads_proximo ON agenda_leads(estado, proximo);
