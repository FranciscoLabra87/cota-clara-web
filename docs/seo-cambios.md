# Bitácora SEO · cotaclara.cl

Plan vigente: `PLAN-SEO.md` (auditoría del 29 de noviembre de 2026, puntaje 60/100).

## Notas de ejecución

- **Rama:** el plan pide `seo/mejoras-auditoria`, pero esta sesión en la nube solo puede pushear a `claude/cotaclara-seo-plan-5eyra9`. Se trabaja ahí, con un commit por fase.
- **Plugins:** esta sesión sí carga `searchfit-seo` y `marketing`, así que no se copiaron las skills de SearchFit a `.claude/skills/`.
- **Código base:** el sitio en vivo salía de la rama `codex/cota-clara-management-system` (PR #3), no de `main`. El 29-11 se unificaron en una sola línea `main`, Codex (con el PR #2), `codex/acceso-ambito`, los íconos del PR #1 y `codex/capacidad-smtp`. El SEO se trabaja encima de esa unión.
- **El sitio en vivo no coincide con ningún commit.** La portada publicada dice «Propiedades y tasaciones con respaldo técnico» (con «Explora Cota Clara», «Usados / Nuevos», «Concepto de marca» y «Todo lo que tu propiedad necesita, con un mismo criterio»), y `/servicios/tasaciones` y `/contacto` también difieren. Esos textos no están en GitHub; probablemente quedaron sin commit en Codex. Antes de publicar la unión hay que recuperarlos.
- **Migraciones antes de publicar la unión:** `20261126_video_propiedad.sql` (la ficha lee `video_clave`), `20261128_gestion_difusion.sql`, `20261129_gestion_meta.sql` y `20261128_acceso_ambito.sql`. Las tres últimas son `CREATE … IF NOT EXISTS` y se pueden repetir; la primera responde «duplicate column name» si ya estaba.

## Fase 0: preparación

- [x] Agentes del proyecto: `.claude/agents/seo-verifier.md` y `.claude/agents/seo-copywriter.md` (Anexo A).
- [x] `PLAN-SEO.md` en la raíz.
- [x] Sección SEO en `CLAUDE.md` (Anexo B).
- [x] Mapa del repositorio (abajo).
- [ ] `seo-auditor` sobre el código: después de recuperar los textos del sitio en vivo, para auditar la versión que de verdad se publicará.

### Mapa del repositorio

| Pieza | Dónde | Nota para el SEO |
| --- | --- | --- |
| Router | App Router, `src/app` | Next 16; `params` es una Promise. |
| Layout raíz | `src/app/layout.tsx` | `lang="es-CL"`. Plantilla de título `%s · Cota Clara`; título por defecto y `og:site_name` «Cota Clara · Patrimonio Inmobiliario». |
| Metadatos por página | `metadatosPagina(titulo, descripcion, ruta)` en `src/lib/metadata.ts` | Arma título, descripción, canónica, Open Graph y Twitter. `og:site_name` sale de `site.nombre · site.bajada`. |
| Portada | `src/app/page.tsx` | Título absoluto. Ya publica un JSON-LD `RealEstateAgent` (vía `jsonLd`). |
| Listados | `ListadoPropiedades` en `/propiedades`, `/comprar`, `/arriendos`, `/retail` y `/proyectos-de-inversion` | El texto de cada uno es solo `title` y `lead`. Las rutas de compra y arriendo salen de `catalogosPorOperacion` (`src/data/site.ts`). |
| Tarjeta | `src/components/PropertyCard.tsx` → `PropertyMedia.tsx` | La foto va con `alt=""` (línea 20 de `PropertyMedia`). |
| Ficha | `src/app/propiedades/[slug]/page.tsx` | `generateMetadata`: título «tituloPropiedad · precio», descripción = `resumen`. Migas visibles en `PageHero`. |
| Servicios | `src/app/servicios/[slug]/page.tsx` + `src/data/services.ts` | Título = `s.nombre`, descripción = `s.bajada`. |
| Datos de propiedades | D1, solo por `src/lib/propiedades.ts` | No hay CMS ni API externa: los títulos sin tildes vienen de la base, se corrigen desde el panel. |
| JSON-LD | `src/lib/json-ld.ts` | Escapa `<`, `>` y `&`. Todo bloque nuevo va por acá. |
| Logos | `src/components/PartnersCarousel.tsx` | El set repetido ya va con `alt=""`. |
| sitemap | `src/app/sitemap.ts` | Dinámico, lee las fichas publicadas de D1. |
| robots | `src/app/robots.ts` | Cierra todo fuera del dominio público. |
| Redirección a www | `worker.ts` | 308 al dominio `www`, también para los estáticos. |
| Cabeceras | `next.config.ts` | Todavía no tiene `redirects()`. |

### Hallazgos que no están en la sección 2 del plan

- **La portada ya tiene JSON-LD.** El plan dice que no hay ninguno, pero `/` publica un `RealEstateAgent` con nombre «Cota Clara · Patrimonio Inmobiliario», teléfono, correo, dirección (con «Edificio Spot Residence Manquehue»), `hasMap`, `slogan` y un `areaServed` con las comunas del inventario. La Fase 3 tiene que **mejorar ese bloque, no sumar otro**: dos `RealEstateAgent` distintos en la misma página confunden a Google.
- El nombre del JSON-LD actual repite «Patrimonio Inmobiliario», que es la bajada y no la marca (INAPI rechazó esa marca en la clase 36, y además es el nombre de otra inmobiliaria de Las Condes).
- `/proyectos-de-inversion` se titula «Proyectos nuevos» y tampoco está en la tabla del plan.
- `/propiedades` (todo el inventario junto) también tiene 31 `alt=""`.
- Descripciones bajo 120 caracteres en vivo: `/vender-y-tasar` (116), `/arriendos` (101), `/comprar` (88), `/retail` (59), `/proyectos-de-inversion` (92), `/propiedades` (112), `/contacto` (87), `/privacidad` (114), `/terminos` (90), `/cookies` (100).

## Fase 1: verificaciones técnicas (sitio publicado, 29-11-2026)

| Chequeo | Resultado | Detalle |
| --- | --- | --- |
| `<html lang>` | OK | `lang="es-CL"` en el layout raíz. No hay que tocarlo. |
| `https://cotaclara.cl/` → www | OK | 308 a `https://www.cotaclara.cl/`. |
| `http://cotaclara.cl/` → https | NO VERIFICADO | El proxy de esta sesión no deja pasar http plano por el puerto 80. Probar desde un computador: `curl -sI http://cotaclara.cl/`. |
| Canonical de la portada | OK | `https://www.cotaclara.cl` (absoluta). |
| robots.txt | OK | Bloquea solo `/api/`, `/acceso`, `/panel` y `/drive`, y apunta al sitemap. |
| sitemap.xml | OK | 46 URLs: 15 páginas fijas y 31 fichas. Incluye `/retail`, que cambia en la Fase 5. |
| Lighthouse móvil | OK, con una alerta | Rendimiento 89, Accesibilidad 100, SEO 100 (`docs/lighthouse-antes.json`, Lighthouse 12 con Chromium sin interfaz). FCP 1,3 s, LCP 3,5 s, TBT 130 ms, CLS 0, Speed Index 1,4 s. El LCP sale de la foto del hero (`.hero__photo`) y pasa los 2,5 s que Google considera buenos: es lo primero a mirar si se quiere subir el rendimiento, pero cambiarlo toca diseño y queda fuera de este plan. |

### Línea base de las páginas públicas (en vivo)

| Ruta | Título | H1 | JSON-LD | `alt=""` | Descripción |
| --- | --- | --- | --- | --- | --- |
| `/` | Cota Clara · Patrimonio Inmobiliario | Propiedades y tasaciones con respaldo técnico | 1 | 13 | 154 car. |
| `/servicios/tasaciones` | Tasaciones · Cota Clara | Conoce el valor real de tu propiedad | 0 | 0 | 157 car. |
| `/servicios/corretaje` | Corretaje · Cota Clara | Vende o arrienda con una estrategia basada en evidencia | 0 | 0 | 151 car. |
| `/servicios/asesoria` | Asesoría · Cota Clara | Decisiones inmobiliarias con respaldo | 0 | 0 | 131 car. |
| `/servicios/gestion-patrimonial` | Gestión de Patrimonio · Cota Clara | Tu propiedad en arriendo, bien administrada | 0 | 0 | 128 car. |
| `/vender-y-tasar` | Vender y tasar tu propiedad · Cota Clara | Vende o tasa tu propiedad | 0 | 0 | 116 car. |
| `/arriendos` | Propiedades en arriendo · Cota Clara | Propiedades en arriendo | 0 | 14 | 101 car. |
| `/comprar` | Propiedades en venta · Cota Clara | Propiedades en venta | 0 | 17 | 88 car. |
| `/retail` | Propiedades usadas · Cota Clara | Propiedades usadas | 0 | 30 | 59 car. |
| `/proyectos-de-inversion` | Proyectos nuevos · Cota Clara | Proyectos nuevos | 0 | 1 | 92 car. |
| `/propiedades` | Propiedades en venta y arriendo · Cota Clara | Propiedades en venta y arriendo | 0 | 31 | 112 car. |
| `/contacto` | Contacto · Cota Clara | Contacta al equipo de Cota Clara | 0 | 0 | 87 car. |
| `/privacidad` | Política de privacidad · Cota Clara | Política de privacidad | 0 | 0 | 114 car. |
| `/terminos` | Términos de uso · Cota Clara | Términos de uso | 0 | 0 | 90 car. |
| `/cookies` | Cookies y preferencias · Cota Clara | Cookies y preferencias | 0 | 0 | 100 car. |

Todas responden 200 y tienen un solo H1.

## TODO(dueño)

- Número de oficina en Av. Manquehue Norte 882 (para `streetAddress` y el Perfil de Empresa en Google).
- Lema del logo: si se mantiene «Patrimonio Inmobiliario» como bajada visible.
- Comprobar desde un computador que `http://cotaclara.cl/` redirige a `https://www.cotaclara.cl/`.

## Fase 2: títulos y descripciones

- Títulos y descripciones de la tabla del plan en `/`, `/servicios/tasaciones`, `/servicios/corretaje`, `/servicios/gestion-patrimonial`, `/arriendos`, `/comprar` y `/vender-y-tasar`. Las comunas de `/arriendos` y `/comprar` se cotejaron con las 31 propiedades publicadas el 29-11.
- La portada dice «Equipo con más de 10 años de experiencia» y no «Más de 10 años de experiencia»: la cifra de `HeroStats` es del equipo, no de la firma.
- Fuera de la tabla del plan, mismo criterio (búsqueda + lugar, 120 a 160 caracteres, sin datos nuevos): `/servicios/asesoria`, `/retail`, `/proyectos-de-inversion`, `/propiedades` y `/contacto`.
- Los servicios llevan `seo.titulo` y `seo.descripcion` en `src/data/services.ts`; el nombre visible («Gestión de Patrimonio», etc.) no cambia.
- Fichas: `src/lib/seo.ts` (con pruebas en `tests/seo.test.ts`) arma «[Tipo] en [operación] en [comuna], [N] dormitorios y [M] m²». Los m² no estaban en el patrón del plan, pero sin ellos había títulos repetidos: dos casas de 4 dormitorios en Ovalle, dos en Quilpué y dos oficinas en Providencia. Con los m², los 31 títulos publicados son únicos. Los proyectos dicen «Departamentos nuevos en venta en [comuna], de 1 a 3 dormitorios», con el rango de sus tipologías.
- La descripción de la ficha empieza con tipo, comuna y precio, sigue con dormitorios, baños y m², y cierra con el resumen del aviso, en 160 caracteres como máximo.
- `og:site_name` pasa a «Cota Clara» en todo el sitio. El lema del logo no se tocó.
- Verificación local (`next start` sobre el build): título, descripción y canónica OK en las 12 páginas fijas. Las fichas con comuna larga llegan a 74 caracteres, que el verificador acepta.
- TODO(dueño): el resumen de la ficha «Departamental / Macul» termina en «ubicado en Av.» (viene cortado desde la importación). Se corrige desde el panel.
- TODO(dueño): los honorarios que menciona la descripción de corretaje son los publicados en `services.ts`, que siguen marcados como referenciales.

## Fase 3: datos estructurados

- `src/components/JsonLd.tsx`: componente reutilizable que serializa con `jsonLd()` (escapa `<`, `>` y `&`, más estricto que el `replace(/</g…)` del plan).
- Portada: se mejoró el `RealEstateAgent` que ya existía, en vez de agregar otro. Nombre «Cota Clara» (antes «Cota Clara · Patrimonio Inmobiliario»), teléfono en formato internacional, imagen `og.png`, logo `icon.svg`, horario de lunes a viernes de 9:00 a 18:30, regiones más las comunas con propiedades publicadas en `areaServed`, y Facebook e Instagram en `sameAs`. La calle va sin el edificio, como en el plan.
- `BreadcrumbList` en `PageHero`, armado con las mismas migas que se ven: lo publican las fichas, los servicios, los listados, `/vender-y-tasar`, `/contacto`, las páginas legales y cualquier página nueva que use `PageHero`. La última miga va sin `item`.
- No se agregaron `aggregateRating`, reseñas ni `FAQPage`.
- Verificado en el HTML del build: los bloques se parsean como JSON y tienen el `@type` correcto.
- TODO(dueño): número de oficina para `streetAddress`.
- TODO(dueño): después del deploy, validar en https://search.google.com/test/rich-results y https://validator.schema.org

## Fase 4: imágenes y encabezados

- Tarjetas: la portada lleva `alt` armado con los datos de la ficha, por ejemplo «Departamento en venta en Viña del Mar» o «…, sector Metro Mirador» (`altPropiedad` en `src/lib/seo.ts`). Cubre la portada, los listados y «Propiedades similares».
- Carrusel de logos: el set repetido ya iba con `aria-hidden="true"` y `alt=""`. Sin cambios.
- La frase de marca de la portada ya no es H2 en el código unificado (es un `<p class="intro__lead">`). En el sitio en vivo todavía lo es, porque ahí corre la versión que no está en GitHub.
- Preguntas frecuentes de la portada y de los servicios: la sección se titula «Preguntas frecuentes» (H2) y cada pregunta es un `<h3>` dentro de su `<summary>`. «Qué cobramos y por qué» pasa de H3 a H2 con la misma clase.
- Sin cambio visual: capturas de `/servicios/tasaciones` antes y después idénticas píxel a píxel (la pregunta sigue en Montserrat 17 px 600).
- Verificación local: un solo H1 y ninguna imagen de contenido sin `alt` en las 12 páginas fijas y en las fichas revisadas.

## Fase 5: URLs y enlaces internos

- `/retail` pasa a `/propiedades-usadas`. `redirects()` en `next.config.ts` responde 308 y conserva la consulta (`/retail?comuna=Ovalle` → `/propiedades-usadas?comuna=Ovalle`). En el mismo commit cambian `segmentos.usado.href`, el enlace del pie, el sitemap y `CLAUDE.md`. Las menciones internas a «retail» del panel y de las pruebas son el nombre del segmento, no la URL, y no se tocaron.
- `/vender-y-tasar` enlaza «tasación de propiedades» a `/servicios/tasaciones`, que queda como la página principal de esa búsqueda. El enlace de la bajada hereda el color del texto, porque el color de enlace por defecto no se lee sobre el fondo oscuro.
- Enlaces rotos: ninguno. Se recorrieron 38 rutas del build local y 47 del sitio en vivo, siguiendo todos los enlaces internos desde la portada.
- El sitemap ya no tiene `/retail` ni otras URLs redirigidas.
- TODO(dueño): títulos sin tildes en la base, que se corrigen desde el panel: «Hermosa Casa / Teniente Serrano / Quilpue», «Hermosa Casa / Sector del Sol / Quilpue», «Departamento / Valparaiso», «Jose Arrieta / Peñalolen» y «Cipres Cordillerano / La Florida». Desde la fase 2 ya no salen en el `<title>`, pero sí en el H1 y en las tarjetas.

## Fase 6: textos de páginas existentes

- `/arriendos`, `/comprar` y `/propiedades-usadas`: texto de 120 a 140 palabras en una sección bajo el listado («Departamentos, casas y oficinas en arriendo», etc.). Va abajo y no arriba para no empujar las propiedades fuera de la primera pantalla. Los párrafos fijos dicen solo lo que el sitio hace (canon, gastos comunes y total mensual en la ficha, pesos o UF, simulador de dividendo en las propiedades en UF) y enlazan a corretaje, tasaciones y administración de arriendos.
- La frase con las comunas se arma en cada visita con lo publicado («Hoy tenemos 14 propiedades en arriendo publicadas. Las encuentras en …»), ordenadas de más a menos propiedades. Así no queda vieja cuando cambia el inventario. Bloque nuevo `catalog-intro.css`.
- `/servicios/gestion-patrimonial`: H1 «Administración de arriendos: tu propiedad, bien administrada»; el primer párrafo dice «arriendo administrado» y el resumen de la tarjeta, «Administración de propiedades en arriendo». El nombre «Gestión de Patrimonio» se mantiene.
- `/servicios/tasaciones`: párrafo con las seis comunas del formulario de tasación, leídas de `site.ts`, y la invitación a consultar por otras comunas.
- Fichas: primer párrafo de la descripción con los datos de la ficha en prosa (`resumenEnProsa`), por ejemplo «Departamento en arriendo en Macul, de 55 m² útiles, con 2 dormitorios, 2 baños y 1 estacionamiento. Precio: $600.000 al mes.».
- Reglas de redacción del plan: oraciones de menos de 25 palabras, salvo la lista de comunas cuando hay muchas, y máximo tres oraciones por párrafo.
- Verificación local: OK en `/arriendos`, `/comprar`, `/propiedades-usadas`, los dos servicios y las fichas. Captura en escritorio y celular sin scroll horizontal.
- TODO(dueño): revisar el tono de los textos nuevos antes del merge.

## Fase 7: páginas locales

- `docs/seo-keywords.md`: mapa de búsquedas por intención, con una sola página por grupo. Sin volúmenes medidos: las herramientas de palabras clave no conectaron en la sesión. TODO(dueño): medirlos en Search Console o en el Planificador de palabras clave.
- `/servicios/tasaciones/las-condes`: texto propio de 317 palabras, armado con lo que ya ofrece el servicio (comparables, rango bajo/base/alto, avalúo fiscal, para qué sirve, tarifa fija). Nombra sectores conocidos de la comuna y la oficina de Av. Manquehue Norte, sin cifras ni plazos. Formulario de tasación con Las Condes ya elegida (prop nueva `comunaTasacion` en `LeadForm`), migas con `BreadcrumbList` y entrada en el sitemap. No se crearon otras comunas: cada una necesita su propio texto.
- `/comprar/[comuna]`: registro en `src/data/comunas.ts` con texto propio para Ovalle (4 en venta) y Quilpué (3 en venta), las dos comunas que hoy llegan a 3. Cada página muestra solo las propiedades de su comuna, con título, descripción, migas y entrada en el sitemap. Si una comuna baja de 3 publicadas, la página queda con `noindex` y sale del sitemap, pero sigue abierta para quien tenga el enlace. Una comuna fuera del registro responde 404.
- Enlaces: `/comprar` nombra las páginas por comuna que tienen stock suficiente; `/servicios/tasaciones` enlaza «tasación de propiedades en Las Condes»; el pie suma «Tasación en Las Condes», «En venta en Ovalle» y «En venta en Quilpué».
- `docs/seo-contenidos.md`: calendario de doce guías, dos al mes de diciembre de 2026 a mayo de 2027, con búsqueda principal, página a la que enlaza y esquema. Antes de la primera hay que crear la sección `/guias`. No se publica ninguna sin revisión del dueño.
- Verificación local: título, descripción, canónica, H1 y `BreadcrumbList` OK en las tres páginas nuevas; las tres están en el sitemap; sin enlaces rotos en 41 rutas.

## Fase 8: verificación final

### Verificador (`seo-verifier`, build local)

- **Sin fallas en las 19 rutas revisadas** (portada, 4 servicios, tasación en Las Condes, `/vender-y-tasar`, `/arriendos`, `/comprar`, `/comprar/ovalle`, `/comprar/quilpue`, `/propiedades-usadas`, `/proyectos-de-inversion`, `/propiedades`, `/contacto` y 4 fichas): `lang="es-CL"`, título y descripción en rango, canónica absoluta propia, un solo H1, `alt` en todas las imágenes de contenido y JSON-LD válido.
- Ningún título, descripción ni canónica se repite en las 38 URLs del sitemap. Las 38 responden 200 sin redirección.
- `/retail` responde 308 hacia `/propiedades-usadas` y conserva la consulta. Probado también en workerd, el runtime del deploy.
- `robots.txt` abre con el host público y cierra con `localhost` y `…workers.dev`. Hay 39 enlaces internos únicos, todos 200. Las rutas inexistentes dan 404.
- Observación que se corrigió: `/terminos`, `/privacidad` y `/cookies` estaban bajo los mínimos; ahora pasan.
- Lighthouse en localhost: Rendimiento 81, Accesibilidad 100, SEO 69. El SEO baja solo porque `robots.txt` cierra el sitio fuera del dominio público, así que **no es comparable** con `docs/lighthouse-antes.json` (89/100/100, sitio en vivo). Por eso no se guardó un `lighthouse-despues.json`. TODO: repetirlo sobre https://www.cotaclara.cl después del deploy.

### Auditor (`seo-auditor`, código)

- **Puntaje: 79/100, contra 60/100 de la auditoría del 29-11.** Por categoría: técnico 88, on-page 76, contenido 68, rendimiento 78, móvil y accesibilidad 92.
- Se corrigió en esta fase:
  - La concordancia de los proyectos nuevos de casas u oficinas («Casas nuevas», «Oficina nueva»), con prueba.
  - Las comunas se comparan sin tildes ni mayúsculas: «Quilpue» cuenta para Quilpué.
  - JSON-LD `WebSite` en la portada, con el nombre «Cota Clara».
  - Precarga de la foto del hero, que es lo que define el LCP: sale como cabecera `Link` con `fetchpriority="high"`.
- **Recomendaciones que no se aplicaron**, porque cambian contenido visible o son decisión del dueño:
  1. H1 con la búsqueda. Portada: el texto que está en vivo, «Propiedades y tasaciones con respaldo técnico», ya es mejor que el del código; se recupera con los cambios de Codex. Servicios: «Tasación de propiedades…», «Corretaje de propiedades…». Fichas: usar `tituloSeoPropiedad` como H1 y dejar el nombre del aviso como bajada.
  2. `/propiedades` casi duplica a `/propiedades-usadas` (hoy solo las separa un proyecto) y no tiene texto. Opciones: `noindex, follow` y sacarla del sitemap, o darle un texto propio. La miga de las fichas podría apuntar a `/comprar` o `/arriendos` según la operación.
  3. `/vender-y-tasar` sigue delgada. Opciones: orientar su título a «vender» o dejarla como página de paso con `noindex, follow`.
  4. En la tarjeta, el enlace dice «Ver ficha». Poner el enlace en el título de la tarjeta, con el mismo `::after` que cubre toda la tarjeta, daría un texto de enlace descriptivo sin cambio visual. Hay que probarlo en el navegador.
  5. Las descripciones de `/comprar`, `/arriendos`, `/propiedades-usadas` y la portada nombran comunas fijas. Se pueden armar desde el inventario con `generateMetadata`, como el texto bajo los listados.
  6. `/proyectos-de-inversion` tiene un solo proyecto y una sola frase.
  7. El sitemap usa la fecha de publicación como `lastModified`; `actualizado_en` sería más exacta.
- **Hallazgo de alto impacto fuera del código:** las descripciones de los 20 avisos importados están copiadas de Corredora Palma Fuentes. Google suele atribuir ese texto al sitio original, así que esas fichas difícilmente posicionan. Hay que reescribirlas o publicar inventario propio, y confirmar la autorización.

## Antes de publicar

1. Recuperar los textos del sitio en vivo que no están en GitHub (cambios sin commit en Codex) y sumarlos a esta rama.
2. Aplicar a la D1 real `20261126_video_propiedad.sql`, `20261128_gestion_difusion.sql`, `20261129_gestion_meta.sql` y `20261128_acceso_ambito.sql`.
3. Unir la rama unificada en `main`. Cloudflare Workers Builds la despliega sola.

## TODO(dueño), todos juntos

- Número de oficina en Av. Manquehue Norte 882, para `streetAddress` y para el Perfil de Empresa en Google.
- Decidir el lema del logo («Patrimonio Inmobiliario» como bajada visible).
- Comprobar desde un computador que `http://cotaclara.cl/` redirige a `https://www.cotaclara.cl/`.
- Confirmar los honorarios de `services.ts`, que se citan en la descripción de corretaje.
- Corregir desde el panel el resumen cortado de «Departamental / Macul», la superficie de Mesa de Aragón (79 contra 78,59 m²) y los títulos sin tildes («Quilpue», «Valparaiso», «Peñalolen», «Jose Arrieta», «Cipres Cordillerano»).
- Reescribir las descripciones copiadas de Palma Fuentes y confirmar la autorización para publicar esos avisos.
- Medir los volúmenes de `docs/seo-keywords.md` en Search Console o en el Planificador de palabras clave.
- Revisar los textos nuevos: listados, Las Condes, Ovalle y Quilpué.
- Después del deploy: validar el JSON-LD en Rich Results Test y validator.schema.org, enviar el sitemap a Search Console y repetir Lighthouse.
