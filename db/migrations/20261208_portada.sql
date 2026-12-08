-- Portada y conteo de fotos desnormalizados en `propiedades`.
--
-- Por qué: los listados, la portada y las vitrinas solo muestran la primera
-- foto de cada propiedad, pero para armarla leían TODAS las fotos de TODO el
-- inventario. Medido contra la D1 real el 8 de diciembre de 2026: 1.156 filas
-- de `propiedad_fotos` por render, contra 120 de `propiedades`. El 91% de las
-- filas leídas se descartaba antes de llegar al navegador.
--
-- Se probó resolverlo con una consulta mejor (subconsulta correlacionada sobre
-- idx_fotos_propiedad, que trae una sola foto por propiedad): lee exactamente
-- las mismas 1.156 filas, porque SQLite recorre el índice completo igual. La
-- única salida es no tocar la tabla de fotos en los listados.
--
-- `fotos_total` va junto a la portada porque el panel muestra cuántas fotos
-- tiene cada propiedad: sin esa columna habría que contar en `propiedad_fotos`
-- y se perdería todo lo ganado.
--
-- Son ALTER TABLE ADD COLUMN, así que NO reconstruyen la tabla y no hace falta
-- el recreo de copias de 20261130_comercial.sql.

ALTER TABLE propiedades ADD COLUMN portada_clave TEXT;
ALTER TABLE propiedades ADD COLUMN portada_alt TEXT NOT NULL DEFAULT '';
ALTER TABLE propiedades ADD COLUMN fotos_total INTEGER NOT NULL DEFAULT 0;

-- Relleno inicial. El mismo UPDATE, acotado a una propiedad, es el que corre
-- cada vez que se sube, se borra o se reordena una foto (recalcularPortada).
UPDATE propiedades SET
  portada_clave = (SELECT clave FROM propiedad_fotos WHERE propiedad_id = propiedades.id ORDER BY orden, id LIMIT 1),
  portada_alt   = COALESCE((SELECT alt FROM propiedad_fotos WHERE propiedad_id = propiedades.id ORDER BY orden, id LIMIT 1), ''),
  fotos_total   = (SELECT COUNT(*) FROM propiedad_fotos WHERE propiedad_id = propiedades.id);
