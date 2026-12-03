-- Saca la calle (y el nombre de villa) de las publicaciones.
--
-- Regla del dueño: ninguna ficha publica calle, número, nombre de villa ni
-- rol, en ninguna parte: título, URL, descripción, alt de las fotos,
-- metadatos, JSON-LD ni mapa. Los avisos importados de Palma Fuentes traían
-- la calle en el título y en el slug, porque así venían en el origen.
--
-- Va por `slug` y no por `id`: el slug es UNIQUE y es el mismo en todas las
-- bases, mientras que los ids de la base local no calzan con los de
-- producción (la local se arma con `npm run db:local-seed` y numera desde 1).
-- Por eso también es idempotente: corrido dos veces, la segunda no encuentra
-- los slugs viejos y no toca nada.
--
-- Los slugs viejos siguen funcionando: `next.config.ts` deja una redirección
-- 301 de cada uno al nuevo. El `video_clave` guarda el slug anterior en su
-- ruta de R2 y no se toca: la clave es una ruta opaca, el sitio la resuelve
-- por propiedad y mover los objetos no agregaría nada.
--
-- Aplicar antes de pushear el código: las redirecciones apuntan a los slugs
-- nuevos y sin esta migración responderían 404.

-- ── Títulos: «Calle / Comuna» pasa a «<Tipo> en <comuna> · N dormitorios» ──
UPDATE propiedades SET titulo = 'Departamento en San Miguel · 2 dormitorios'   WHERE slug = '200819-varas-mena-san-miguel';
-- En producción este ya decía «Departamento en Macul · 2 dormitorios»; va
-- igual para que una base recién sembrada con db/import-palma-fuentes.sql,
-- que trae el título del origen, quede como la de producción.
UPDATE propiedades SET titulo = 'Departamento en Macul · 2 dormitorios'       WHERE slug = '201517-departamental-macul';
UPDATE propiedades SET titulo = 'Casa en La Florida · 3 dormitorios'           WHERE slug = '201525-cipres-cordillerano-la-florida';
UPDATE propiedades SET titulo = 'Casa en Ovalle · 4 dormitorios'               WHERE slug = '201541-los-ciruelos-orientes-ovalle';
UPDATE propiedades SET titulo = 'Casa en Ovalle · 3 dormitorios'               WHERE slug = '201543-los-jacaranda-ovalle';
UPDATE propiedades SET titulo = 'Casa en Ovalle · 3 dormitorios'               WHERE slug = '201545-pedro-barrios-ovalle';
UPDATE propiedades SET titulo = 'Departamento en Providencia · 3 dormitorios'  WHERE slug = '201604-galvarino-gallardo-providencia';
UPDATE propiedades SET titulo = 'Departamento en Peñalolén · 3 dormitorios'    WHERE slug = '201700-jose-arrieta-penalolen';
UPDATE propiedades SET titulo = 'Departamento en San Joaquín · 2 dormitorios'  WHERE slug = '201704-vicuna-mackenna-metro-rodrigo-de-araya';
UPDATE propiedades SET titulo = 'Casa en Ovalle · 4 dormitorios'               WHERE slug = '201540-irma-alcayaga-cortes-ovalle';
UPDATE propiedades SET titulo = 'Casa en Quilpué · 4 dormitorios'              WHERE slug = '202043-hermosa-casa-teniente-serrano-quilpue';
UPDATE propiedades SET titulo = 'Departamento en Viña del Mar · 3 dormitorios' WHERE slug = '202057-departamento-mesa-de-aragon-vina';
UPDATE propiedades SET titulo = 'Casa en Macul · 2 dormitorios'                WHERE slug = 'arriendo-40490-casa-villa-macul';

-- ── Ubicación: fuera la calle y la villa ──
-- Decía «Carmen / Santa Isabel» y «Villa Macul · Metro Quilín». El nombre de
-- la estación de Metro sí se puede mostrar.
UPDATE propiedades SET sector = 'Santiago Centro' WHERE slug = 'venta-38945-departamento-santiago-centro-carmen';
UPDATE propiedades SET sector = 'Metro Quilín'    WHERE slug = 'arriendo-40490-casa-villa-macul';

-- ── Descripciones y resúmenes ──
UPDATE propiedades
   SET descripcion = REPLACE(
         descripcion,
         'Emplazada en calle Ciprés Cordillerano, entre Rojas de Magallanes y Del Prado, cuenta con una excelente conectividad',
         'Cuenta con una excelente conectividad')
 WHERE slug = '201525-cipres-cordillerano-la-florida';

UPDATE propiedades
   SET descripcion = REPLACE(
         descripcion,
         'Ubicado estratégicamente sobre Av. Vicuña Mackenna, justo frente a la estación de Metro Rodrigo de Araya',
         'Ubicado justo frente a la estación de Metro Rodrigo de Araya')
 WHERE slug = '201704-vicuna-mackenna-metro-rodrigo-de-araya';

UPDATE propiedades
   SET descripcion = REPLACE(descripcion, 'ubicada en Avenida Las Palmas, sector Peña Blanca', 'ubicada en el sector Peña Blanca')
 WHERE slug = '202040-hermosa-casa-pena-blanca';

UPDATE propiedades
   SET descripcion = REPLACE(descripcion, 'Villa Macul', 'Macul'),
       resumen     = REPLACE(resumen,     'Villa Macul', 'Macul')
 WHERE slug = 'arriendo-40490-casa-villa-macul';

UPDATE propiedades
   SET descripcion = REPLACE(
         descripcion,
         'Se ubica en Carmen, a pasos de Avenida Santa Isabel, con buena conectividad',
         'Se ubica en Santiago Centro, con buena conectividad')
 WHERE slug = 'venta-38945-departamento-santiago-centro-carmen';

UPDATE propiedades SET actualizado_en = datetime('now')
 WHERE slug IN (
   '200819-varas-mena-san-miguel',
   '201517-departamental-macul',
   '201525-cipres-cordillerano-la-florida',
   '201540-irma-alcayaga-cortes-ovalle',
   '201541-los-ciruelos-orientes-ovalle',
   '201543-los-jacaranda-ovalle',
   '201545-pedro-barrios-ovalle',
   '201604-galvarino-gallardo-providencia',
   '201700-jose-arrieta-penalolen',
   '201704-vicuna-mackenna-metro-rodrigo-de-araya',
   '202040-hermosa-casa-pena-blanca',
   '202043-hermosa-casa-teniente-serrano-quilpue',
   '202057-departamento-mesa-de-aragon-vina',
   'arriendo-40490-casa-villa-macul',
   'arriendo-40911-departamento-san-miguel-curinanca',
   'arriendo-41124-departamento-la-florida-froilan-roa',
   'venta-38945-departamento-santiago-centro-carmen'
 );

-- ── Slugs (al final: los de arriba todavía buscan por el slug viejo) ──
UPDATE propiedades SET slug = 'arriendo-200819-departamento-san-miguel'                      WHERE slug = '200819-varas-mena-san-miguel';
UPDATE propiedades SET slug = 'arriendo-201517-departamento-macul'                           WHERE slug = '201517-departamental-macul';
UPDATE propiedades SET slug = 'venta-201525-casa-la-florida'                                 WHERE slug = '201525-cipres-cordillerano-la-florida';
UPDATE propiedades SET slug = 'venta-201540-casa-ovalle'                                     WHERE slug = '201540-irma-alcayaga-cortes-ovalle';
UPDATE propiedades SET slug = 'venta-201541-casa-ovalle'                                     WHERE slug = '201541-los-ciruelos-orientes-ovalle';
UPDATE propiedades SET slug = 'venta-201543-casa-ovalle'                                     WHERE slug = '201543-los-jacaranda-ovalle';
UPDATE propiedades SET slug = 'venta-201545-casa-ovalle'                                     WHERE slug = '201545-pedro-barrios-ovalle';
UPDATE propiedades SET slug = 'venta-201604-departamento-providencia'                        WHERE slug = '201604-galvarino-gallardo-providencia';
UPDATE propiedades SET slug = 'venta-201700-departamento-penalolen'                          WHERE slug = '201700-jose-arrieta-penalolen';
UPDATE propiedades SET slug = 'venta-201704-departamento-san-joaquin-metro-rodrigo-de-araya' WHERE slug = '201704-vicuna-mackenna-metro-rodrigo-de-araya';
UPDATE propiedades SET slug = 'venta-202043-casa-quilpue'                                    WHERE slug = '202043-hermosa-casa-teniente-serrano-quilpue';
UPDATE propiedades SET slug = 'venta-202057-departamento-vina-del-mar'                       WHERE slug = '202057-departamento-mesa-de-aragon-vina';
UPDATE propiedades SET slug = 'arriendo-40911-departamento-san-miguel'                       WHERE slug = 'arriendo-40911-departamento-san-miguel-curinanca';
UPDATE propiedades SET slug = 'arriendo-40490-casa-macul'                                    WHERE slug = 'arriendo-40490-casa-villa-macul';
UPDATE propiedades SET slug = 'arriendo-41124-departamento-la-florida-metro-mirador'         WHERE slug = 'arriendo-41124-departamento-la-florida-froilan-roa';
UPDATE propiedades SET slug = 'venta-38945-departamento-santiago-centro'                     WHERE slug = 'venta-38945-departamento-santiago-centro-carmen';
