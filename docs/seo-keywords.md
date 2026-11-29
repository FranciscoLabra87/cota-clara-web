# Mapa de búsquedas · cotaclara.cl

Propuesta del 29-11-2026 (Fase 7 de `PLAN-SEO.md`). Agrupa las búsquedas por intención y asigna a cada grupo **una sola página**, para que dos páginas del sitio no compitan por lo mismo.

**Sin volúmenes medidos.** Las herramientas de palabras clave no estaban disponibles en la sesión. Antes de priorizar, mide cada grupo con el informe «Rendimiento» de Search Console (cuando el dominio tenga datos) o con el Planificador de palabras clave de Google Ads. TODO(dueño).

## Grupos y página asignada

| Grupo | Búsquedas de ejemplo | Intención | Página | Estado |
| --- | --- | --- | --- | --- |
| Marca | cota clara, cota clara propiedades | Navegación | `/` | Listo |
| Corredora en Santiago | corredora de propiedades santiago, corredor de propiedades las condes | Contratar | `/` | Título actualizado |
| Vender una propiedad | vender mi departamento, vender casa providencia, cómo vender mi propiedad | Contratar | `/servicios/corretaje` (entrada: `/vender-y-tasar`) | Título actualizado |
| Arrendar como propietario | arrendar mi departamento, corredora de arriendos | Contratar | `/servicios/corretaje` | Título actualizado |
| Administración de arriendos | administración de arriendos santiago, administración de propiedades, arriendo administrado | Contratar | `/servicios/gestion-patrimonial` | H1 y textos actualizados |
| Tasación general | tasación de propiedades santiago, tasación comercial departamento, tasador de propiedades | Contratar | `/servicios/tasaciones` | Título actualizado |
| Tasación por comuna | tasación de propiedades las condes, tasador las condes | Contratar, local | `/servicios/tasaciones/las-condes` | Página nueva |
| Tasación por comuna (siguientes) | tasación providencia, tasación vitacura, tasación ñuñoa, tasación la reina, tasación lo barnechea | Contratar, local | `/servicios/tasaciones/<comuna>` | Pendiente: cada una con texto propio |
| Asesoría | asesoría compra departamento, tasación para herencia, partición de propiedad | Contratar / informarse | `/servicios/asesoria` | Título actualizado |
| Buscar arriendo | arriendo departamento la florida, arriendo oficina providencia, departamentos en arriendo santiago | Buscar | `/arriendos` | Título y texto actualizados |
| Buscar arriendo por comuna | arriendo departamento providencia, arriendo departamento macul | Buscar, local | `/arriendos/<comuna>` | Ninguna comuna llega hoy a 3 arriendos publicados |
| Buscar compra | casas en venta santiago, departamentos en venta viña del mar | Buscar | `/comprar` | Título y texto actualizados |
| Buscar compra por comuna | casas en venta ovalle, casas en venta quilpué | Buscar, local | `/comprar/ovalle`, `/comprar/quilpue` | Páginas nuevas |
| Usadas | propiedades usadas en venta, departamentos usados | Buscar | `/propiedades-usadas` | URL nueva (antes `/retail`) |
| Proyectos nuevos | departamentos nuevos estación central, proyectos con entrega inmediata | Buscar / invertir | `/proyectos-de-inversion` y la ficha del proyecto | Título actualizado |
| Guías | cuánto cuesta tasar una propiedad, avalúo fiscal vs valor comercial, qué hacer con una propiedad heredada | Informarse | Guías (ver `docs/seo-contenidos.md`) | Propuestas, sin publicar |

## Reglas para no canibalizar

- `/vender-y-tasar` es una puerta de entrada: enlaza a corretaje y a tasaciones, pero no compite por «tasación de propiedades». Esa búsqueda es de `/servicios/tasaciones`.
- Una página por comuna solo si tiene texto propio. Las de compra se indexan mientras la comuna tenga 3 o más propiedades en venta (`MINIMO_PROPIEDADES_COMUNA` en `src/data/comunas.ts`); con menos quedan con `noindex` y fuera del sitemap.
- Las guías enlazan al servicio que corresponde y nunca repiten el título del servicio.

## Próximas páginas locales sugeridas

1. Tasación en Providencia, Vitacura y Ñuñoa: son comunas del formulario de tasación. Cada una necesita un texto propio de 300 a 500 palabras, sin cifras inventadas.
2. Arriendos por comuna: cuando La Florida, Providencia o Santiago lleguen a 3 arriendos publicados. Hoy tienen 2 cada una.
3. Venta en Viña del Mar: cuando llegue a 3 propiedades en venta. Hoy tiene 2.
