-- Contenido de los proyectos de inversión, contrastado con los tres brochures.
-- Precios y promociones quedan pendientes de confirmación: precio_valor = 0
-- se muestra como «Consultar». Los planos no constituyen stock de venta.
-- Los proyectos nuevos quedan en borrador hasta que sus medios estén listos.
-- Repetir esta carga conserva las modificaciones posteriores del panel.

-- Retira la dirección de los alt heredados sin tocar las fotos ni su orden.
-- El borrador de Santolaya se traslada a la nueva URL conservando su id.
UPDATE propiedad_fotos
SET alt = 'Proyecto Santolaya en Ñuñoa'
WHERE lower(alt) LIKE '%seminario%775%'
  AND propiedad_id IN (
    SELECT id FROM propiedades
    WHERE slug = 'departamento-nunoa-seminario'
      AND titulo = 'Seminario 775'
      AND condicion = 'nuevo'
      AND estado = 'BORRADOR'
      AND baja_en IS NULL
      AND NOT EXISTS (
        SELECT 1 FROM propiedades WHERE lower(slug) = 'proyecto-santolaya-nunoa'
      )
  );

WITH proyectos (
  slug_anterior, titulo_anterior, slug, titulo, tipo, operacion, condicion, comuna, sector,
  precio_valor, precio_moneda, resumen, descripcion, caracteristicas,
  publicada, estado
) AS (
VALUES
  (
    NULL, NULL, 'parque-mackenna', 'Parque Mackenna',
    'departamento', 'venta', 'nuevo', 'Macul', 'Metro Camino Agrícola', 0, 'UF',
    'Estudios y departamentos de 1 y 2 dormitorios en Macul, a pasos del Metro Camino Agrícola.',
    json_array(
      'Parque Mackenna está en Macul, a pasos del Metro Camino Agrícola, en un sector residencial cercano a universidades, institutos profesionales, cafeterías y restaurantes.',
      'Las torres III y IV contemplan estudios de 33 m² totales, departamentos de 1 dormitorio y 1 baño de 39 m² totales y departamentos de 2 dormitorios y 2 baños de 55 m² totales. Todas estas tipologías incluyen terraza.',
      'Los departamentos son full eléctricos, con cocina americana con cubierta de cuarzo, ventanas de PVC con termopanel y piso de gres porcelánico esmaltado.',
      'Imágenes referenciales y superficies aproximadas. Consulta por precios y disponibilidad vigente.'
    ),
    json_array(
      'Piscinas', 'Quinchos exteriores', 'Salones gourmet y salas de cine',
      'Sala de cowork por edificio', 'Gimnasio', 'Bicicleteros'
    ),
    date('now'), 'BORRADOR'
  ),
  (
    'departamento-nunoa-seminario', 'Seminario 775', 'proyecto-santolaya-nunoa', 'Proyecto Santolaya en Ñuñoa',
    'departamento', 'venta', 'nuevo', 'Ñuñoa', 'Metro Irarrázaval', 0, 'UF',
    'Estudios y departamentos de 1 y 2 dormitorios en Ñuñoa, en el sector de Metro Irarrázaval y Barrio Italia.',
    json_array(
      'Proyecto de Santolaya en Ñuñoa, cerca del Metro Irarrázaval, Barrio Italia y Parque Bustamante. El edificio combina departamentos y oficinas, estas últimas con acceso independiente.',
      'Las tipologías incluyen estudios de 36,34 m² totales, departamentos de 1 dormitorio y 1 baño de 40,63 m² totales y departamentos de 2 dormitorios y 2 baños desde 51,23 hasta 62,59 m² totales.',
      'Los departamentos tienen cocina eléctrica equipada con horno, microondas y campana, ventanas con termopanel y piso fotolaminado.',
      'Imágenes referenciales y superficies aproximadas. Consulta por precios, entrega y disponibilidad vigente.'
    ),
    json_array(
      'Sky bar y espacios de estar en cubierta', 'Piscina y jardín', 'Quinchos',
      'Sala de cowork', 'Gimnasio', 'Bicicletero cerrado'
    ),
    date('now'), 'BORRADOR'
  )
)
INSERT INTO propiedades (
  slug, titulo, tipo, operacion, condicion, comuna, sector,
  precio_valor, precio_moneda, resumen, descripcion, caracteristicas,
  publicada, estado
)
SELECT COALESCE(anterior.slug, proyectos.slug), proyectos.titulo, proyectos.tipo,
       proyectos.operacion, proyectos.condicion, proyectos.comuna, proyectos.sector,
       proyectos.precio_valor, proyectos.precio_moneda, proyectos.resumen,
       proyectos.descripcion, proyectos.caracteristicas, proyectos.publicada,
       proyectos.estado
FROM proyectos
LEFT JOIN propiedades AS anterior
  ON anterior.slug = proyectos.slug_anterior
  AND anterior.titulo = proyectos.titulo_anterior
  AND anterior.condicion = 'nuevo'
  AND anterior.estado = 'BORRADOR'
  AND anterior.baja_en IS NULL
WHERE NOT EXISTS (
    SELECT 1 FROM propiedades WHERE lower(propiedades.slug) = proyectos.slug
  )
  AND (
    anterior.id IS NOT NULL OR NOT EXISTS (
      SELECT 1 FROM propiedades WHERE lower(propiedades.slug) = proyectos.slug_anterior
    )
  )
ON CONFLICT(slug) DO UPDATE SET
  slug = 'proyecto-santolaya-nunoa',
  titulo = excluded.titulo,
  comuna = excluded.comuna,
  sector = excluded.sector,
  latitud = NULL,
  longitud = NULL,
  precio_valor = excluded.precio_valor,
  precio_moneda = excluded.precio_moneda,
  precio_periodo = NULL,
  etiquetas = '[]',
  resumen = excluded.resumen,
  descripcion = excluded.descripcion,
  caracteristicas = excluded.caracteristicas,
  portada_alt = CASE
    WHEN lower(propiedades.portada_alt) LIKE '%seminario%775%' THEN excluded.titulo
    ELSE propiedades.portada_alt
  END,
  actualizado_en = datetime('now')
WHERE propiedades.slug = 'departamento-nunoa-seminario'
  AND propiedades.titulo = 'Seminario 775'
  AND propiedades.condicion = 'nuevo'
  AND propiedades.estado = 'BORRADOR'
  AND propiedades.baja_en IS NULL;

-- Los leads conservan su relación con el proyecto tras el cambio de URL.
UPDATE solicitudes
SET propiedad = 'proyecto-santolaya-nunoa'
WHERE propiedad = 'departamento-nunoa-seminario'
  AND NOT EXISTS (
    SELECT 1 FROM propiedades WHERE lower(slug) = 'departamento-nunoa-seminario'
  )
  AND EXISTS (
    SELECT 1 FROM propiedades WHERE slug = 'proyecto-santolaya-nunoa'
  );
-- Actualiza la ficha de Habite solo si conserva el resumen y título originales.
-- El slug y los registros vinculados se conservan, junto con la edición que se
-- haga después de esta carga.
UPDATE propiedades
SET titulo = 'Proyecto Habite en Cerrillos',
    resumen = 'Departamentos de Habite de 1 y 2 dormitorios, a 5 minutos a pie del Metro Cerrillos. El proyecto cuenta con piscina, quinchos, gimnasio y patio de juegos.',
    descripcion = json_array(
      json_extract(descripcion, '$[0]'),
      json_extract(descripcion, '$[1]'),
      json_extract(descripcion, '$[2]'),
      'Los espacios comunes incluyen piscina, quinchos, salón gourmet, gimnasio, pista de trote interior, zona de boxeo, patio de juegos y bicicleteros.',
      json_extract(descripcion, '$[3]')
    ),
    actualizado_en = datetime('now')
WHERE slug = 'proyecto-habite-cerrillos'
  AND condicion = 'nuevo'
  AND operacion = 'venta'
  AND comuna = 'Cerrillos'
  AND baja_en IS NULL
  AND titulo = 'Proyecto Habite en Cerrillos · 1 y 2 dormitorios'
  AND resumen = 'Departamentos de 1 y 2 dormitorios cerca de Metro Cerrillos, con piscina, quinchos, gimnasio y patio de juegos.'
  AND json(descripcion) = json_array(
    'Proyecto de Habite Inmobiliaria en Cerrillos, a unos 5 minutos a pie de Metro Cerrillos (Línea 6), cerca del Parque Bicentenario y con acceso a la Autopista General Velásquez.',
    'Los departamentos de 1 dormitorio y 1 baño tienen entre 29,26 y 34,10 m² útiles y entre 31,30 y 40,92 m² totales. Los de 2 dormitorios y 1 baño tienen entre 42,32 y 44,66 m² útiles y entre 44,34 y 46,64 m² totales. Las superficies son aproximadas y varían según la tipología.',
    'El edificio es full electric. Los departamentos cuentan con cocina amoblada y equipada con horno, encimera y campana eléctrica, termo individual y conexión para lavadora.',
    'Imágenes referenciales. Consulta por precios y disponibilidad vigente.'
  );
