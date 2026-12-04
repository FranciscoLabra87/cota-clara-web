-- Amplía la ficha de leads y conserva las referencias de actividades y tareas.
--
--   Local:  npx wrangler d1 execute cota-clara-db --local --persist-to .wrangler/state --file=db/migrations/20261203_leads.sql
--   Remoto: npx wrangler d1 execute cota-clara-db --remote --file=db/migrations/20261203_leads.sql
--
-- Para ampliar el CHECK se reemplaza solo la columna de etapa. Los IDs y la
-- tabla que referencian las actividades y las tareas conservan sus datos.
ALTER TABLE crm_interesados ADD COLUMN etapa_nueva TEXT NOT NULL DEFAULT 'nuevo'
  CHECK(etapa_nueva IN ('nuevo','contactado','buscando','agendada','confirmada','visito','negociacion','cerrado','descartado'));
UPDATE crm_interesados SET etapa_nueva = etapa;
DROP INDEX idx_crm_interesados_propiedad;
ALTER TABLE crm_interesados DROP COLUMN etapa;
ALTER TABLE crm_interesados RENAME COLUMN etapa_nueva TO etapa;
CREATE INDEX idx_crm_interesados_propiedad ON crm_interesados(propiedad_id, etapa);

ALTER TABLE crm_interesados ADD COLUMN perfil_profesional TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_interesados ADD COLUMN renta TEXT NOT NULL DEFAULT 'sin_evaluar' CHECK(renta IN ('sin_evaluar','cumple','no_cumple'));
ALTER TABLE crm_interesados ADD COLUMN sector TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_interesados ADD COLUMN plazo TEXT NOT NULL DEFAULT 'sin_definir' CHECK(plazo IN ('sin_definir','inmediata','tres_meses','seis_meses','proximo_ano'));
ALTER TABLE crm_interesados ADD COLUMN valoracion TEXT NOT NULL DEFAULT 'sin_valorar' CHECK(valoracion IN ('sin_valorar','grata','neutra','dificil'));
ALTER TABLE crm_interesados ADD COLUMN canal TEXT NOT NULL DEFAULT 'manual' CHECK(canal IN ('manual','meta','whatsapp','otro'));
ALTER TABLE crm_interesados ADD COLUMN marketing_aceptado_en TEXT;
ALTER TABLE crm_interesados ADD COLUMN marketing_aceptado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL;
ALTER TABLE crm_interesados ADD COLUMN semaforo TEXT NOT NULL DEFAULT 'sin_evaluar' CHECK(semaforo IN ('sin_evaluar','rojo','amarillo','verde'));
ALTER TABLE crm_interesados ADD COLUMN problema TEXT NOT NULL DEFAULT '';
ALTER TABLE crm_interesados ADD COLUMN diagnostico TEXT NOT NULL DEFAULT '';
