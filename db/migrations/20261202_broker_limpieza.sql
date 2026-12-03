-- Borra las copias que dejó 20261202_broker.sql.
--
--   Local:  npx wrangler d1 execute cota-clara-db --local --persist-to .wrangler/state --file=db/migrations/20261202_broker_limpieza.sql
--   Remoto: npx wrangler d1 execute cota-clara-db --remote --file=db/migrations/20261202_broker_limpieza.sql
--
-- Correrla SOLO después de verificar que las ocho hijas quedaron con la misma
-- cantidad de filas que su copia y que `PRAGMA foreign_key_check` sale limpio.

DROP TABLE IF EXISTS copia_sesiones;
DROP TABLE IF EXISTS copia_log_eventos;
DROP TABLE IF EXISTS copia_drive_archivos;
DROP TABLE IF EXISTS copia_crm_interesados;
DROP TABLE IF EXISTS copia_crm_actividades;
DROP TABLE IF EXISTS copia_tareas;
DROP TABLE IF EXISTS copia_solicitudes;
DROP TABLE IF EXISTS copia_redes_publicaciones;
