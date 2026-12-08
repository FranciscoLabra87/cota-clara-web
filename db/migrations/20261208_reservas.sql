-- Reserva de visitas desde la ficha pública.
--
--   Local:  npx wrangler d1 execute cota-clara-db --local --persist-to .wrangler/state --file=db/migrations/20261208_reservas.sql
--   Remoto: npx wrangler d1 execute cota-clara-db --remote --file=db/migrations/20261208_reservas.sql
--
-- Todo es ALTER TABLE ADD COLUMN con DEFAULT: SQLite no reconstruye la tabla,
-- así que no hay que respaldar y devolver las hijas como en 20261130_comercial.sql.
--
-- Las visitas viven en agenda_eventos junto a los eventos del equipo, no en una
-- tabla aparte: así el calendario del panel, el ICS y la medida del choque de
-- horarios leen una sola tabla.
ALTER TABLE agenda_eventos ADD COLUMN tipo TEXT NOT NULL DEFAULT 'evento' CHECK(tipo IN ('evento','visita'));
ALTER TABLE agenda_eventos ADD COLUMN propiedad_id INTEGER REFERENCES propiedades(id) ON DELETE SET NULL;
ALTER TABLE agenda_eventos ADD COLUMN solicitud_id INTEGER REFERENCES solicitudes(id) ON DELETE SET NULL;
ALTER TABLE agenda_eventos ADD COLUMN interesado_id INTEGER REFERENCES crm_interesados(id) ON DELETE SET NULL;
ALTER TABLE agenda_eventos ADD COLUMN visitante TEXT NOT NULL DEFAULT '';
ALTER TABLE agenda_eventos ADD COLUMN rut TEXT NOT NULL DEFAULT '';
ALTER TABLE agenda_eventos ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE agenda_eventos ADD COLUMN telefono TEXT NOT NULL DEFAULT '';
ALTER TABLE agenda_eventos ADD COLUMN duracion INTEGER NOT NULL DEFAULT 30;
ALTER TABLE agenda_eventos ADD COLUMN estado TEXT NOT NULL DEFAULT 'confirmada'
  CHECK(estado IN ('pendiente','confirmada','cancelada','realizada'));
ALTER TABLE agenda_eventos ADD COLUMN confirmada_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;
ALTER TABLE agenda_eventos ADD COLUMN confirmada_en TEXT;

-- Una solicitud reserva una sola visita. El índice es UNIQUE y parcial porque
-- los eventos del equipo dejan la columna en NULL.
CREATE UNIQUE INDEX IF NOT EXISTS idx_agenda_solicitud ON agenda_eventos(solicitud_id) WHERE solicitud_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_agenda_propiedad ON agenda_eventos(propiedad_id, fecha, estado);
CREATE INDEX IF NOT EXISTS idx_agenda_estado ON agenda_eventos(tipo, estado, fecha);

-- El RUT se pide en el primer paso, junto al nombre, para que quede capturado
-- aunque la persona abandone antes de elegir el horario.
ALTER TABLE solicitudes ADD COLUMN rut TEXT NOT NULL DEFAULT '';

-- La llave del segundo paso. Se entrega una sola vez, en la respuesta del
-- formulario, y es lo único que autoriza a colgarle una visita a esa solicitud.
ALTER TABLE solicitudes ADD COLUMN reserva_clave TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_solicitudes_reserva_clave ON solicitudes(reserva_clave) WHERE reserva_clave IS NOT NULL;
