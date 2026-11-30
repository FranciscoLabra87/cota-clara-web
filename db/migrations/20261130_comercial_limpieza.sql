-- Borra las copias que dejó 20261130_comercial.sql.
--
--   Local:  npx wrangler d1 execute cota-clara-db --local --persist-to .wrangler/state --file=db/migrations/20261130_comercial_limpieza.sql
--   Remoto: npx wrangler d1 execute cota-clara-db --remote --file=db/migrations/20261130_comercial_limpieza.sql
--
-- Correrla recién después de verificar los conteos y PRAGMA foreign_key_check.
-- Mientras las copias estén, los datos de las hijas están dos veces en la base.

DROP TABLE IF EXISTS copia_propiedad_fotos;
DROP TABLE IF EXISTS copia_propiedad_visitas;
DROP TABLE IF EXISTS copia_propiedad_ficha;
DROP TABLE IF EXISTS copia_crm_interesados;
DROP TABLE IF EXISTS copia_crm_actividades;
DROP TABLE IF EXISTS copia_tipologias;
DROP TABLE IF EXISTS copia_unidades;
DROP TABLE IF EXISTS copia_tareas;
