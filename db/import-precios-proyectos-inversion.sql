-- Precios desde informados para estos tres proyectos.
-- Conserva el mínimo del stock disponible y cualquier otro monto ya cargado.
WITH precios(slug, uf) AS (
  VALUES ('parque-mackenna', 3200),
         ('proyecto-habite-cerrillos', 2073),
         ('proyecto-santolaya-nunoa', 3400)
)
UPDATE propiedades
SET precio_valor = precios.uf,
    precio_moneda = 'UF',
    precio_desde = 1,
    actualizado_en = datetime('now')
FROM precios
WHERE propiedades.slug = precios.slug
  AND propiedades.condicion = 'nuevo'
  AND propiedades.operacion = 'venta'
  AND propiedades.estado = 'PUBLICADA'
  AND propiedades.baja_en IS NULL
  AND (precio_valor = 0 OR (precio_valor = precios.uf AND precio_moneda = 'UF' AND precio_desde = 0))
  AND NOT EXISTS (
    SELECT 1 FROM unidades
    WHERE unidades.propiedad_id = propiedades.id
      AND unidades.estado = 'disponible'
  );
