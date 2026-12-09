# Cota Clara · sitio web

Sitio de **Cota Clara** (bajada: Patrimonio Inmobiliario), firma de corretaje, tasaciones, asesoría y gestión patrimonial en Santiago de Chile. Lema: "El valor de saber."

## Cómo trabajar en este repo

- Responde en español (Chile).
- Sé directo y eficiente: cambios chicos e incrementales, sin documentación ni refactors que no se pidan. Pregunta antes de cambios grandes de estructura o diseño.
- Antes de cada commit, `npm run build` debe pasar.
- Commits en español sobre `main`, salvo que se pida una rama.

## Estado

- Repo: https://github.com/FranciscoLabra87/cota-clara-web (rama `main`). Carpeta local: `C:\Users\franc\dev\cota-clara-web`.
- El sitio completo ya está commiteado y pusheado a `main`.

## Stack y comandos

- Next.js 16 (App Router), React 19 y TypeScript. Sin Tailwind ni CSS-in-JS: CSS plano con BEM.
- Se despliega en **Cloudflare Workers** con `@opennextjs/cloudflare`. Bindings en `wrangler.jsonc`: `DB` (D1), `FOTOS` (R2) e `IMAGES`.
- En vivo en `https://www.cotaclara.cl` y `https://cotaclara.cl`, ambos apuntando al Worker.
- **Correo:** `cotaclara.cl` está registrado en NIC Chile y delegado a Cloudflare (`mona` y `darwin.ns.cloudflare.com`), así que todo el DNS se maneja en Cloudflare. Los buzones viven en el hosting de WireNet: el 18 de noviembre de 2026 el MX ya apuntaba a `host12.wirenetchile.com`, con SPF (`ip4:138.117.150.12`), DKIM (`default._domainkey`) y DMARC `p=none`. `contacto@cotaclara.cl` es el buzón de comunicación del equipo. `info@cotaclara.cl` es el remitente de todo lo automático, el «no responder» (`LEADS_FROM` = `Cota Clara <info@cotaclara.cl>`), y no es una casilla real: no existe en el hosting.
- **El correo saliente va por Resend** (`src/lib/correo.ts`, con `fetch` a su API, sin paquete). El dominio `cotaclara.cl` está verificado en Resend (DKIM en `resend._domainkey` y el subdominio `send`). Basta con los secretos `RESEND_API_KEY` y `LEADS_FROM` del Worker. Si se borra `RESEND_API_KEY`, el mismo código cae al SMTP del hosting (`src/lib/smtp.ts`, con `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` y `SMTP_PASS`); en el Worker quedaron cargados los tres primeros apuntando a `host12.wirenetchile.com` con `info@`, sin contraseña, y no se usan mientras exista la clave de Resend. Plan gratis de Resend: 3.000 correos al mes y 100 al día.
- **El envío real está probado**: el 1 de diciembre de 2026 se mandó una solicitud de verdad desde una ficha a `https://www.cotaclara.cl/api/contacto`. Quedó guardada con `correo = 'enviado'`, entró sola al CRM y la confirmación llegó a Recibidos en Gmail, no a spam. La prueba se borró después (la solicitud, el interesado y su actividad). El estado de la confirmación no se guarda en la base, solo va al log: para verla hay que mirar `npx wrangler tail` mientras se manda.
- Comandos: `npm install` · `npm run dev` (http://localhost:3000) · `npm run build` · `npm start`.
- `npm run build` corre además `scripts/capacidad-build.mjs`, que mide el Worker y los assets ya compilados y deja el resultado para el panel de capacidad.
- **`npm run build` es `opennextjs-cloudflare build`**, no `next build`: compila Next y empaqueta el Worker en `.open-next/`, que es lo que se despliega. Tarda más, pero es lo que sale al aire. Para una revisión rápida de tipos y compilación está `npm run build:next`.
- Por eso `open-next.config.ts` fija `buildCommand: 'next build'`. Si no, OpenNext correría `npm run build`, que ahora es él mismo, y se llamaría en círculo.
- Base local: `npm run db:local-schema` la crea, `npm run db:local-consulta -- "SELECT ..."` la consulta. `next dev` la monta sola desde `.wrangler/state`.
- `npm run preview` compila el Worker y lo corre en workerd, el runtime real. La documentación de OpenNext dice que Windows no está soportado, pero acá funciona; si algún día se rompe, la salida es WSL.
- **El deploy lo hace Cloudflare Workers Builds**, conectado al repo desde el panel de Cloudflare: despliega en cada push a `main`. Funciona con los comandos que Cloudflare trae por defecto (`npm run build` y `npx wrangler deploy`) justamente porque `npm run build` arma el Worker; no hay que configurar nada en el panel. El deploy busca `.open-next/.build/open-next.config.edge.mjs`: si ese archivo no está, responde «Could not find compiled Open Next config».
- **El botón Retry del panel reconstruye el mismo commit de esa corrida, no el último.** Si el arreglo está en un commit posterior, Retry lo vuelve a fallar igual. Para probar un arreglo hay que pushear.
- GitHub Actions (`.github/workflows/ci.yml`) **no despliega**: corre las pruebas y el build como control. Cloudflare no lo espera, así que una prueba caída se ve en GitHub pero no frena el deploy; para que lo frenara habría que correr `npm test` también en el build command de Cloudflare.
- **El `main` del Worker es `worker.ts`**, no `.open-next/worker.js`: atiende las dos rutas del Drive que mueven muchos bytes (`/drive/subidas/:id/partes/:n` y `/drive/archivos/:id`) pasando el cuerpo directo entre el pedido y R2, y le entrega todo lo demás al Worker de OpenNext. Esas rutas no pasan por Next, así que tampoco por las cabeceras de `next.config.ts`: las suyas las pone `src/lib/drive.ts`. Las mismas dos rutas existen en `src/app/drive/` para `npm run dev`, que no usa `worker.ts`. Además aplica la caché de borde de lo público: un acierto se entrega sin llamar al Worker de OpenNext, así que no gasta CPU.
- El tamaño del Worker se comprueba con `npx wrangler deploy --dry-run`; el límite actual de Cloudflare es 64 MiB sin comprimir para Free y Paid. `pdf-lib`, de las fichas en PDF, aporta buena parte del paquete.
- Turbopack es el bundler por defecto en `dev` y `build`; no hace falta `--turbopack`.
- En rutas dinámicas, `params` es una Promise: `const { slug } = await params`.
- Alias `@/*` → `src/*`. `next build` no corre lint (en Next 16 `next lint` y la opción `eslint` del config ya no existen).

## Marca

| Uso | Color |
| --- | --- |
| Azul Petróleo (principal) | `#0B2F4A` |
| Terracota (acento) | `#C65A32` |
| Terracota para botones con texto blanco (contraste 5.1:1) | `#B4502B` |
| Gris Claro | `#E6E6E6` |
| Carbón (texto) | `#222222` |
| Blanco | `#FFFFFF` |

- Tipografías locales en `src/app/fonts` (next/font/local). Montserrat 500/600/700 para títulos y logo; Source Sans 3 400/400 itálica/600 para texto. Variables `--font-montserrat` y `--font-source-sans`.
- Concepto: "Cota Clara es una firma inmobiliaria que combina precisión técnica, transparencia y experiencia para proteger y potenciar tu patrimonio."
- Logo en `src/components/Logo.tsx`: SVG con una C, una cruz de cota y un cuadrado terracota. Variantes `color` y `negativo`.
- "Patrimonio Inmobiliario" se usa solo como bajada, nunca como marca: INAPI rechazó esa marca en la clase 36.

## CSS (BEM + Flexbox)

- Los tokens (colores, tipografía, espacios, radios, sombras) están en `src/styles/tokens.css`; reset y estilos base en `src/styles/base.css`.
- Un bloque por archivo en `src/styles/blocks/<bloque>.css`, importado en `src/app/globals.css`. Para un bloque nuevo, crea su archivo e impórtalo ahí.
- Selectores planos `.bloque`, `.bloque__elemento`, `.bloque--modificador`: sin anidar y sin ids para estilos. Layouts con Flexbox.
- Usa siempre las variables de tokens, no colores sueltos.

## Estructura

- `src/app`:
  - `page.tsx`: home.
  - `propiedades/`: listado con filtros de todo el inventario, y la ficha en `[slug]`.
  - `proyectos-de-inversion/`, `retail/` y `comercial/`: el mismo listado, una línea de trabajo cada uno. `oficinas/`: el mismo listado filtrado por tipo, no por línea. Las cinco páginas usan `ListadoPropiedades`.
  - `servicios/[slug]`: corretaje, tasaciones, asesoria, gestion-patrimonial.
  - `contacto/` y `api/contacto/route.ts`.
  - `acceso/`: ingreso corporativo. `panel/`: área interna, con `clave/`, `usuarios/`, `propiedades/`, `proyectos/`, `solicitudes/`, `fichas/`, `drive/`, `crm/` y `tareas/` (el seguimiento de cada propiedad está en `propiedades/<id>/seguimiento`, y el stock de un proyecto en `propiedades/<id>/unidades`).
  - `api/auth/` (login, logout, cambiar-clave), `api/panel/usuarios/`, `api/panel/propiedades/` (con `<id>/baja`, `<id>/destacada`, `<id>/unidades`, `<id>/unidades/importar` y `<id>/tipologias`), `api/panel/solicitudes/`, `api/panel/drive/`, `api/panel/crm/` y `api/panel/tareas/`.
  - `drive/`: subida de partes y descarga de archivos del Drive. En producción las atiende `worker.ts`; estas versiones son para `npm run dev`.
  - `fotos/[...clave]`: entrega las fotos desde R2. Va fuera de `api/` porque a esas rutas se les aplica una CSP con `sandbox` que rompe el visor del navegador.
  - `sitemap.ts`, `robots.ts`, `not-found.tsx`, `icon.svg`.
- `src/components`:
  - Layout: Header (transparente hasta hacer scroll, con menú móvil), Footer, WhatsAppButton, SectionHead, PageHero.
  - Panel: CrmTablero (kanban de interesados de una propiedad, con su historial en un `<dialog>`) y TareasTablero (kanban de tareas).
  - Propiedades: PropertyCard, PropertyMedia, PropertyExplorer (filtros sincronizados con la URL), SearchBar, MortgageCalculator, Gallery (lightbox con `<dialog>`), PropertyMap (mapa de la portada con Leaflet y teselas de OpenStreetMap; carga la librería recién cuando la sección entra en pantalla).
  - Formularios: LeadForm, con variantes `tasacion`, `contacto` y `visita`.
  - Portada: HeroStats (cifras de trayectoria) y PartnersCarousel (logos de inmobiliarias, en `public/images/inmobiliarias`).
  - Proyectos: UnidadesPanel (stock del panel: tipologías, unidades y carga desde planilla) y TablaTipologias (el stock en la ficha pública).
  - Gráficos: Illustration, Icon, Logo.
- `src/data`:
  - `site.ts`: contacto, navegación, comunas y `whatsappHref`.
  - `properties.ts`: tipos y helpers de presentación (`tituloPropiedad`, `comunasDisponibles`). El inventario no vive acá.
  - `services.ts`: 4 servicios, cada uno con lo que incluye, pasos, honorarios y preguntas frecuentes.
- `src/lib`:
  - `format.ts`: números en es-CL y precios en UF/CLP.
  - `filters.ts`: filtros y orden del listado. Dormitorios y baños son mínimos («2 o más»); en un proyecto cuentan los de su tipología más grande (`dormitoriosMax` y `banosMax` del `ResumenStock`). El orden por defecto es `sugerido` (destacadas, después las que tienen foto, después por fecha), no `recientes`: ordenado por fecha, la vitrina abría con los kioscos de 3 m². El filtro de precio funciona también sin operación elegida, con topes que dicen su moneda.
  - `leads.ts`: arma el aviso al equipo y la confirmación a la persona (asunto, texto y HTML).
  - `correo.ts`: la puerta del correo saliente. Manda por Resend si hay `RESEND_API_KEY`; si no, por `smtp.ts`, el SMTP del hosting.
  - `solicitudes.ts`: guarda en D1 lo que llega por los formularios, mide el tope contra el abuso y lo lista para el panel.
  - `visitas.ts`: el contador de visitas de las fichas, sumado por propiedad y por día en hora de Chile.
  - `unidades.ts`, `validar-unidad.ts` e `importar-unidades.ts`: el stock por unidades de los proyectos. Ver su sección.
  - `ficha-tecnica.ts`: los antecedentes técnicos de una propiedad (rol del SII, recepción, estado de conservación), en la tabla `propiedad_ficha`, que solo lee el panel.
  - `respuesta-email.ts`: el correo con la respuesta a una solicitud desde `/panel/solicitudes`.
  - `cache-borde.ts`: qué se guarda en la caché de borde, con qué llave y por cuánto. Ver su sección.
  - `capacidad.ts`: lo que ocupa el sitio (D1, R2, el repo y el último build) para el panel de capacidad del inicio.
  - `crypto.ts`: funciones puras del acceso (PBKDF2, tokens, RUT, política de contraseñas). Sin imports de Next ni Cloudflare, para que `scripts/crear-admin.mjs` las use tal cual.
  - `auth.ts`: sesiones, cookies y bitácora sobre D1. Reexporta lo de `crypto.ts`.
  - `guardias.ts`: `exigirSesion` y `exigirAdmin` para Server Components. Van aparte porque `redirect()` no sirve dentro de un route handler.
  - `turnstile.ts`: verificación anti-bot, opcional.
  - `db.ts`: bindings de Cloudflare (`DB` y `FOTOS`). Aparte de `auth.ts` para que los módulos de datos no arrastren `next/headers`.
  - `propiedades.ts`: el inventario sobre D1, de lectura pública y de escritura desde el panel.
  - `validar-propiedad.ts`: límites del formulario, compartidos por crear y editar.
  - `imagenes.ts`: valida las imágenes por sus bytes reales, no por la extensión ni el Content-Type.
  - `panel-api.ts`: los chequeos de sesión que repite cada endpoint del panel.
  - `dominio.ts`: decide si el host de la petición es el dominio público. Lo usa `robots.ts` para no dejar indexar la dirección `…workers.dev`.
  - `texto.ts`: cómo se parten los campos de varias líneas del panel (`lineas` para listas, `parrafos` para la descripción). Lo usan igual el formulario y la validación, para que guardar una ficha sin tocarla no la cambie.
  - `sesion.ts`: la consulta de sesión a partir de la cookie, sin imports de Next. La usan `auth.ts` y el Worker propio.
  - `drive.ts`: el Drive interno sobre R2: tipos permitidos, cuota, subida por partes, lectura, borrado y las respuestas de las dos rutas que atiende `worker.ts`.
  - `crm.ts`: interesados, etapas, actividades y resúmenes del CRM. `crm-etapas.ts` tiene las etapas y los tipos de actividad aparte, para que el tablero, que corre en el navegador, no arrastre el acceso a la base.
  - `tareas.ts`: tareas del equipo, con responsable, fecha límite y enlace a una propiedad o a un interesado. `tareas-estados.ts` tiene las columnas aparte, por la misma razón que `crm-etapas.ts`.
  - `inventario-panel.ts`: el tablero de `/panel/propiedades` (vistas por estado; filtros por línea, operación, tipo, comuna, dormitorios, baños y destacadas, sincronizados con la URL; dormitorios y baños se cuentan igual que en el listado público; búsqueda y lo que le falta a cada aviso). Puro, lo usan la página y el navegador. El tablero actúa por fila (publicar, editar, ver, destacar con la estrella) y en lote sobre lo marcado (publicar, pasar a borrador, destacar, quitar destacada y dar de baja, con confirmación).
  - `fecha.ts`: `horaDeChile`, que pasa las fechas UTC de SQLite a hora de Chile en el servidor.
  - `json-ld.ts`: serializa los datos estructurados escapando `<`, `>` y `&`. Todo `<script type="application/ld+json">` va por acá, nunca con `JSON.stringify` directo: un texto de la base podría cerrar el bloque y meter un script.

## Acceso corporativo

- Enlace **Acceso Corporativo** en la cabecera (en terracota, con el ícono `key`), fuera del array `navegacion`: no es navegación pública.
- Se entra con RUT y contraseña en `/acceso`. Tres roles: `ADMIN` gestiona usuarios y publica en redes, `EDITOR` hace el resto del panel, y `BROKER` es el corredor externo (ver su sección).
- Desde `/panel/usuarios` un administrador cambia el rol de otra cuenta (`POST /api/panel/usuarios/<id>/rol`). Nadie cambia su propio rol: como quien pide el cambio es un administrador activo, así el panel nunca se queda sin administradores. El cambio rige en la siguiente acción de esa persona, sin cerrarle la sesión, porque el rol se lee de la base en cada request. Queda en la bitácora como `ROL_CAMBIADO`, con el rol de antes y el nuevo.
- Cuentas en producción: Francisco Labra (16.367.941-8) y Gustavo Palma (16.319.187-3), los dos administradores.
- La autorización se repite en cada página (`exigirSesion` / `exigirAdmin`) y en cada route handler. No hay middleware: OpenNext todavía no soporta el runtime Node de `proxy.ts`.
- Quién puede qué se decide en dos lugares y se repite en cada página y en cada endpoint: `exigirSesion` / `exigirEquipo` / `exigirAdmin` en `guardias.ts` para los Server Components, y `exigirSesionApi` / `exigirEquipoApi` / `exigirAdminApi` en `panel-api.ts` para los route handlers. Los nombres de los roles en pantalla salen de `src/lib/roles.ts`, que es puro y lo usan igual el servidor y el navegador.
- Clonado del sistema de AG Casco Histórico: PBKDF2 de 100.000 iteraciones con salt, comparación en tiempo constante, token de sesión de 256 bits guardado solo como SHA-256, bloqueo a los 5 intentos, freno de 20 fallos por IP en 15 minutos, cookie `HttpOnly` + `Secure` + `SameSite=Strict`, y hash de descarte para que un RUT inexistente no se delate por tiempo de respuesta.
- Ninguna contraseña entra al repo. El primer administrador se crea con `node scripts/crear-admin.mjs --rut ... --nombre "..."`, que imprime una clave temporal una sola vez. Desde `/panel/usuarios` se crean las demás cuentas, igual con clave temporal.
- Si nadie puede entrar a resetear una clave (por ejemplo, el único administrador la perdió), está `node scripts/resetear-clave.mjs --rut ... [--clave ...] --remote`. Sin `--clave` genera una al azar; con `--clave` usa la indicada. En los dos casos queda temporal, desbloquea la cuenta, cierra sus sesiones y lo anota en la bitácora.
- El administrador principal es el RUT 16.367.941-8. Su clave inicial se dejó, a pedido suyo, como los 4 últimos números del RUT antes del guion; al primer ingreso el sistema obliga a cambiarla. Para las cuentas de los socios el panel genera claves al azar, a propósito: una clave derivada del RUT la adivina cualquiera que lo conozca, y la cuenta queda expuesta hasta el primer ingreso de su dueño.
- Cambiar o resetear una contraseña cierra todas las sesiones de esa persona. Desactivar una cuenta también.
- Turnstile es opcional: sin `TURNSTILE_SECRET_KEY` el login funciona sin widget. Apenas se define el secreto pasa a ser obligatorio.
- Todo queda en `log_eventos`: `LOGIN_OK`, `LOGIN_FAIL`, `CLAVE_CAMBIADA`, `USUARIO_CREADO`, etc.

## Broker externo

- `BROKER` es un corredor de fuera que promociona nuestras propiedades. Ve **Inicio, Fichas, Proyectos, Tareas y Solicitudes**, y nada más: no entra a Propiedades, CRM, Drive, Usuarios ni Redes, ni a la ficha técnico-legal, ni al seguimiento, ni al stock de un proyecto. Las páginas que no le tocan lo devuelven a `/panel` y sus endpoints responden 403.
- En Fichas arma la **ficha comercial** de cualquier propiedad y descarga el PDF. No edita el aviso ni sube fotos.
- **Su enlace de difusión** es cualquier dirección del sitio con `?b=CODIGO`. El código son 8 caracteres al azar (`codigo_broker` en `usuarios`, único entre los que lo tienen), se asigna solo al crear la cuenta o al pasarla a broker, y se muestra en el inicio del panel y al lado de cada ficha publicada, con un botón para copiarlo.
- `LeadForm` lee el `?b=` al montarse y lo guarda en la pestaña (`sessionStorage`), así sigue valiendo si la persona navega antes de escribir. Lo manda en el `POST` y **lo resuelve el servidor** (`brokerPorCodigo`): si el código no existe, no es de un broker o la cuenta está desactivada, la solicitud entra igual, sin dueño. Queda en `solicitudes.broker_id`.
- En Solicitudes el broker ve **solo las que trajo su enlace**, y en modo lectura: no responde, no reintenta y no borra. El trato con el cliente lo lleva Cota Clara. El aviso al equipo lleva una fila más con el nombre del broker; la confirmación a la persona no lo nombra.
- El código no se borra al sacarle el rol: las solicitudes que trajo siguen apuntando a él y su enlace vuelve a funcionar si vuelve a ser broker. Mientras no lo sea, ese enlace no atribuye nada.
- `brokers.ts` es la puerta a la base; `broker-codigo.ts` tiene el alfabeto, el largo y la normalización, sin imports, porque lo usa también el formulario público.

## Inventario de propiedades

- Vive en D1, no en archivos. `src/data/properties.ts` quedó solo con los tipos y los helpers de presentación.
- `src/lib/propiedades.ts` es la única puerta a la tabla. Los arreglos (etiquetas, descripción, características) se guardan como JSON en TEXT.
- Dos estados: `BORRADOR` no se ve en el sitio, `PUBLICADA` sí. El sitio público filtra siempre por `estado = 'PUBLICADA' AND baja_en IS NULL`.
- **Baja lógica**, en la columna `baja_en` (NULL = activa): «Borrar» desde el panel ya no borra la fila. La marca de baja, la despublica y la saca del sitio, del CRM, de las tareas, de las fichas y de los proyectos, pero conserva fotos, seguimiento, visitas y fichas para poder reactivarla. `propiedadesDelPanel()` las omite salvo con `{ incluirBajas: true }`, que solo pide `/panel/propiedades`; ahí se ven con la casilla «Mostrar las dadas de baja» y se reactivan. Reactivar deja la propiedad en `BORRADOR`, nunca publicada sola, y publicar una de baja responde 409.
- `DELETE /api/panel/propiedades/<id>` da de baja. El borrado real, que sí se lleva las fotos de R2, es `DELETE …?definitivo=1`: solo `ADMIN` y solo sobre una propiedad que ya está de baja. Dar de baja y reactivar también van por `POST /api/panel/propiedades/<id>/baja` con `{ baja: true | false }`. En la bitácora quedan `PROPIEDAD_DADA_DE_BAJA`, `PROPIEDAD_REACTIVADA` y `PROPIEDAD_ELIMINADA`.
- **Tres líneas de trabajo**, en la columna `condicion`: `nuevo` son los **Proyectos de inversión** (`/proyectos-de-inversion`), `usado` es **Retail** (`/retail`) y `comercial` es **Comercial** (`/comercial`). Por defecto, usado; se elige en el panel. El menú lleva un enlace a cada una, y la portada una vitrina por línea (hasta 3, primero las destacadas) que se oculta si la línea no tiene publicadas. `/propiedades` sigue con todo junto, fuera del menú: lo usan el buscador de la portada y los enlaces antiguos. Las fichas de las tres líneas siguen en `/propiedades/<slug>`. Nombres, bajadas y los textos de su vitrina en `segmentos`, y el orden en `condiciones` (`src/data/properties.ts`): sumar una línea no obliga a tocar la portada.
- La línea es el eje de los segmentos; el **tipo** es otra cosa (`departamento`, `casa`, `oficina`, `local`, `kiosko`, en `tipos`). Una oficina puede ser Comercial o Retail; desde el 30 de noviembre de 2026 las 16 publicadas están todas en Comercial, para que la línea calce con su bajada («Locales, oficinas y kioscos»). La columna se llama `condicion` por historia, porque nació con `nuevo` y `usado`. `/oficinas`, en el menú, es el único listado que filtra por tipo y no por línea: muestra las oficinas de cualquiera de las tres.
- **Las oficinas, los locales y los kioscos publican solo la comuna, nunca la dirección exacta**, para que otra corredora no se cuelgue del aviso. Lo decide `ubicacionPublicaSoloComuna(tipo)` en `src/data/properties.ts`, y lo aplica `hidratar(..., { publica: true })` en `propiedades.ts`: en las lecturas públicas esas fichas salen con `sector` vacío y sin `latitud` ni `longitud`, así que tampoco llevan mapa. El panel sigue viendo y guardando los dos campos, que son del equipo. Por lo mismo publicar uno de esos tipos no exige coordenadas, y el slug se arma sin el sector. El título, el resumen y la descripción se escriben a mano, y las fotos tampoco pasan por la regla: ahí la dirección, la fachada desde la calle y los letreros de la vereda no deben aparecer.
- **Cambiar un CHECK de `propiedades` obliga a reconstruir la tabla, y eso se lleva las hijas.** SQLite no sabe alterar un CHECK, y el `DROP TABLE` dispara los `ON DELETE CASCADE` de fotos, visitas, fichas, CRM, tipologías y unidades. `PRAGMA defer_foreign_keys` no lo evita y `PRAGMA foreign_keys = OFF` es un no-op dentro del lote de D1: las dos cosas se probaron y la base local perdió sus 348 fotos. Por eso `db/migrations/20261130_comercial.sql` copia cada hija a una tabla `copia_*` antes y la devuelve después, y deja las copias hasta que se verifique (las borra `20261130_comercial_limpieza.sql`). El CHECK de `tipo` quedó aceptando además `bodega`, `galpon` y `terreno`, reservados, para no repetir la operación.
- **La portada, el listado, las fichas y el sitemap son `force-dynamic`**, pero **con caché de borde de un minuto** (`src/lib/cache-borde.ts`): publicar desde el panel se ve en el sitio dentro de ese minuto, no al tiro. El desfase se cambió a cambio de no caerse: sin caché, cada visita renderizaba de nuevo y el sitio se pasaba del techo de CPU del plan gratis. Si el tráfico lo pide, el siguiente paso es ISR con caché incremental en R2, no volver a los archivos.
- `PropertyExplorer` filtra en el navegador sobre la lista completa. Sirve bien hasta unos cientos de propiedades; más que eso, los filtros tienen que pasar a SQL. Pinta de a 24 tarjetas con un «Ver más»: filtrar sigue siendo sobre todo el inventario, lo que se acota es lo que se dibuja.
- En el teléfono (≤700 px) los filtros viven dentro de un `<dialog>` que abre un botón «Filtrar (n)»; en el computador el mismo formulario se dibuja donde siempre, porque el diálogo queda en `display: contents`.
- Las fotos van a R2 con una clave `propiedades/<id>/<timestamp>-<uuid>.<ext>` y se sirven por `/fotos/`. El bucket no es público.
- La primera foto es la portada. Se reordenan con las flechas del panel: `PUT /api/panel/propiedades/<id>/fotos` recibe el arreglo completo de ids y lo rechaza entero (409) si no calza exactamente con las fotos de esa propiedad, así que una pestaña con la lista vieja no deja la galería a medio ordenar.
- **La portada y el conteo de fotos están desnormalizados en `propiedades`**, en `portada_clave`, `portada_alt` y `fotos_total`. Los listados, la portada del sitio, las vitrinas, el panel y las sugeridas de los correos muestran una sola foto por tarjeta, y antes la buscaban leyendo **todas** las fotos de **todo** el inventario: 1.276 filas de D1 por render, de las que 1.156 se descartaban. Ahora son 120, un 91% menos, medido contra la D1 real. Se probó resolverlo con una consulta mejor (subconsulta correlacionada sobre `idx_fotos_propiedad`): lee las mismas 1.156 filas, porque SQLite recorre el índice completo igual. La única salida era no tocar `propiedad_fotos` en los listados.
- `hidratar(..., { galeria: true })` es lo que trae la galería completa, y solo lo piden la ficha pública (`propiedadPorSlug`), el panel de una propiedad (`propiedadPorId`) y `/panel/redes`, que arma el caption en el navegador y necesita todas las fotos. Todo lo demás se queda con la portada.
- **El panel cuenta las fotos con `fotosTotal`, nunca con `imagenes.length`**: en los listados ese arreglo trae a lo más un elemento.
- **`recalcularPortada(id)` es la única cosa que escribe esas tres columnas**, y corre al subir, borrar y reordenar. En el reordenamiento va dentro del mismo `batch`, para que la portada no quede apuntando a la foto que estaba primera antes. Es idempotente. **Quien inserte fotos por SQL tiene que recalcular**: por eso `db/import-palma-fuentes.sql` termina con ese `UPDATE`. Una carga por SQL sin él deja el aviso sin foto en el listado y el contador del panel en cero, sin que nada falle.
- Eliminar definitivamente una propiedad borra también sus objetos de R2: el `ON DELETE CASCADE` solo limpia la tabla, no el bucket. Dar de baja no borra nada.
- **El inventario actual son 20 avisos y 348 fotos capturados del sitio de Corredora Palma Fuentes** (`db/import-palma-fuentes.sql`, con su origen en `db/palma-fuentes-source.json`). `npm run db:seed` y `npm run db:local-seed` corren esa importación; es repetible y no pisa lo editado desde el panel. De esos 20, solo Eco Estación es un proyecto nuevo; los otros 19 son usados. Las fotos importadas usan claves `palma-fuentes/<id>/<orden>-<hash>.<ext>`, que `claveValida()` acepta además de las del panel.
- **A eso se suman las 27 unidades comerciales de la lista MQ** (`Willy.xlsx`), cargadas el 30 de noviembre de 2026 por SQL y `wrangler r2`, no por el panel: 13 oficinas (ids 61 a 73), 12 locales (ids 74 a 85) y 2 kioscos en Chillán (ids 86 y 87), todas en arriendo y todas marcadas DISPONIBLE en la planilla y, salvo dos, con el aviso vigente en `mqasset.cl`. Van sin dirección, sin coordenadas y sin características, con el m² y los baños leídos de la planilla y una descripción breve escrita a partir del aviso. Las oficinas 64 y 71 son las dos que figuran disponibles solo en la planilla: no tienen aviso público ni fotos, y llevan una portada temporal rotulada como tal. De las fotos del aviso se descartan las que ubican el inmueble: a los kioscos se les dejaron cuatro del interior de la galería y se botaron la toma desde la calle y una donde se leía el letrero de «se arrienda» de un tercero con su teléfono.
- Los cambios de esquema sobre una base que ya existe van en `db/migrations/`, y `db/schema.sql` los incluye para bases nuevas. **Una migración se aplica a la D1 real antes de pushear el código que la necesita**: las consultas nombran sus columnas, así que si el deploy llega primero, todas las páginas públicas responden 500.
- **Ninguna ficha publica la calle, el número, el nombre de la villa ni el rol**, en ningún tipo de propiedad: ni en el título, ni en la URL, ni en la descripción, ni en el alt de las fotos, ni en los metadatos, ni en el JSON-LD, ni en el mapa. Es la regla del dueño, y va más allá de `ubicacionPublicaSoloComuna`, que solo tapa el sector y las coordenadas de los tipos comerciales. `db/migrations/20261201_sin_calles.sql` limpió los 16 avisos de Palma Fuentes que traían la calle en el título y en el slug («Varas Mena / San Miguel» pasó a «Departamento en San Miguel · 2 dormitorios»), y `next.config.ts` deja una redirección 301 de cada slug viejo al nuevo, porque esas direcciones andan sueltas en WhatsApp y en los portales. Se aplicó a la D1 real el 2 de diciembre de 2026, antes de pushear el código. Va por `slug` y no por `id`, así que es idempotente y sirve igual en la base local.
- **El mapa de la portada muestra un área, no un pin.** Un punto exacto sobre el callejero de OpenStreetMap es la dirección escrita de otra forma: basta acercar para leer la calle y el número. `src/lib/ubicacion-aproximada.ts` redondea la coordenada a una cuadrícula de ~1 km **en el servidor**, para que la exacta no viaje al navegador ni quede en el HTML, y `PropertyMap` dibuja un círculo de 750 m con el zoom tapado en 15. El panel y las fichas en PDF siguen usando la coordenada real, que es del equipo.
- **El 2 de diciembre de 2026 se aplicaron a la D1 real `20261201_redes.sql` y `20261202_broker.sql`, en ese orden.** La de redes faltaba desde que se desplegó el panel de redes, así que `/panel/redes` venía fallando en producción; la del broker la nombra en su copia y no corría sin ella. La del broker agrega el rol `BROKER`, `usuarios.codigo_broker` y `solicitudes.broker_id`, y reconstruye `usuarios` por el CHECK con el mismo recreo de copias que `20261130_comercial.sql` (acá son ocho hijas: sesiones, bitácora, Drive, CRM, actividades, tareas, solicitudes y redes). Se verificó que las ocho calzaran con sus copias y que `PRAGMA foreign_key_check` saliera limpio, y después se corrió `20261202_broker_limpieza.sql`: ya no hay tablas `copia_*`.
- **El 8 de diciembre de 2026 se aplicó a la D1 real `20261208_portada.sql`**, antes de pushear: agrega `portada_clave`, `portada_alt` y `fotos_total` a `propiedades` y las rellena. Son `ALTER TABLE ADD COLUMN` más un `UPDATE`, así que no reconstruyen la tabla y no hizo falta el recreo de copias. Se verificó que las 69 filas quedaran calzando una a una con `propiedad_fotos` y que un render del listado pasara de 1.276 filas leídas a 120.
- **Al 30 de noviembre de 2026 no queda ninguna migración anterior sin aplicar en la D1 real**: `20261120_unidades.sql`, `20261130_baja_propiedad.sql` y `20261130_comercial.sql` están aplicadas en ese orden, y esa misma fecha se corrió `20261130_comercial_limpieza.sql` tras verificar que los conteos de las ocho tablas hijas calzaban uno a uno con sus copias y que `PRAGMA foreign_key_check` salía limpio. Ya no hay tablas `copia_*`.
- Cada propiedad puede llevar `latitud` y `longitud` para su área en el mapa de la portada. Son opcionales: desde el 9 de diciembre de 2026 publicar ya no las exige, porque esa regla dejaba al equipo sin poder republicar desde el panel. Sin ellas la propiedad no sale en el mapa y su ficha en PDF va sin mapa; el tablero del panel la marca como «No sale en el mapa». Si vienen, tienen que venir las dos.
- También puede llevar `frente` y `fondo`: las medidas del terreno en metros, con hasta dos decimales. Son opcionales y pueden venir las dos, una o ninguna. Van aparte de los m² porque no se deducen de ellos, y la ficha las muestra como «16 m de frente × 22,5 m de fondo».
- **Descripción:** se escribe en el panel con una línea en blanco entre párrafos; los saltos de línea dentro de un párrafo se respetan y la ficha los muestra (`white-space: pre-line`). Un párrafo de más de 2.000 caracteres o más de 40 párrafos se rechazan con un mensaje, en vez de cortarse en silencio. Las listas cortas (etiquetas, características) sí se recortan a su máximo.
- Cada ficha publica su portada como vista previa al compartirla (`og:image`, `twitter:card` grande), con la URL armada desde el host de la visita para que funcione antes de que apunte el dominio. La canónica va siempre a `site.url`.
- El listado manda al navegador una versión recortada de cada propiedad (sin descripción, características ni galería): `PropertyExplorer` solo necesita lo que muestra la tarjeta.
- **Las fotos se sirven reducidas.** `next/image` usa un cargador propio (`src/lib/image-loader.ts`, `images.loader` en `next.config.ts`) que le pide a `/fotos` el ancho que necesita el hueco (`?w=`). La ruta valida el ancho contra la lista cerrada de `src/lib/foto-url.ts` —cada par (foto, ancho) es una transformación que Cloudflare cuenta aparte—, la genera en WEBP con el binding `IMAGES` y la guarda en R2 bajo `derivadas/<ancho>/<clave>.webp`, así que solo se transforma la primera vez. Sin binding o si el transformador falla, entrega el original. Las derivadas se pueden borrar sin perder nada: se rehacen solas.
- La primera foto de la galería va con `priority`: es el LCP de la ficha.
- **Visitas:** la ficha avisa con un `POST /api/visitas` desde el navegador al abrirse (`ContadorVisita`), una vez por ficha y por pestaña. Se cuenta desde el navegador y no al renderizar en el servidor porque Next precarga las fichas cuando sus enlaces aparecen en pantalla, y eso inflaría la cuenta. No cuentan los borradores, las visitas del equipo con sesión abierta ni los buscadores. Se suman en `propiedad_visitas`, una fila por propiedad y por día en hora de Chile, sin guardar nada de quién visitó. Tope de 20.000 visitas contadas por día entre todas las propiedades, para que un script no gaste la cuota de escrituras de D1 y tumbe el formulario y el panel. El panel muestra el total y los últimos 7 días. Son aproximadas: un script podría inflarlas hasta el tope.

## Stock por unidades

- **Un proyecto no es una tabla nueva: es una propiedad con `condicion = 'nuevo'` y `operacion = 'venta'`.** Las `tipologias` y las `unidades` cuelgan de ella, así que slug, fotos, mapa, CRM, visitas, fichas y SEO siguen funcionando sin tocarse. `asegurarProyecto()` rechaza cargar stock en un retail o en un arriendo.
- `src/lib/unidades.ts` es la única puerta a las dos tablas. `validar-unidad.ts` tiene los límites, compartidos por crear, editar e importar. `importar-unidades.ts` es el lector de la planilla: puro, sin Next ni base, para que el panel y el servidor lean lo mismo.
- **El precio «desde» no lleva columna propia:** se escribe en `propiedades.precio_valor` con el mínimo de las unidades disponibles (`recalcularDesde()`), que es lo que ya leen el listado, las tarjetas, los filtros, el sitemap y los dos PDF. Si no queda stock se conserva el último precio y la ficha avisa. Con unidades, la moneda pasa a UF.
- Cuatro estados por unidad: `disponible`, `reservada`, `vendida` y `bloqueada`. El sitio publica solo las dos primeras; el panel ve todo. Se cambian de a varias (`PATCH /api/panel/propiedades/<id>/unidades`), que es como llega el aviso de la inmobiliaria, y el lote se rechaza entero si un id no es de ese proyecto.
- El listado sigue filtrando en el navegador: la lista recortada lleva un `ResumenStock` por proyecto (total, disponibles, desde, rango de dormitorios y de superficie) armado en dos consultas para todo el listado, no una por ficha. Los dormitorios de un proyecto son el rango de sus tipologías, no la columna de la propiedad.
- **La entrada en el panel es `/panel/proyectos`**, en la barra y con su tarjeta en el inicio: lista los proyectos en venta con sus unidades, las disponibles y el «desde». De ahí se abre el stock de cada uno; también se llega desde la propiedad y desde el listado.
- **Carga desde la planilla** en `/panel/propiedades/<id>/unidades`: se pega lo de Excel, con la primera fila nombrando las columnas. Se reconocen encabezados con tildes y abreviaturas, el tabulador, el punto y coma y los números a la chilena (`4.500,5`). Hacen falta al menos `numero` y `precio uf`. Una fila mala no bota la carga: se informa su línea.
- La unidad se reconoce por su `numero` (`UNIQUE (propiedad_id, numero)`), así que volver a cargar la misma planilla actualiza en vez de duplicar. Sin confirmar, el endpoint solo compara y devuelve qué cambiaría; recién con `confirmar` escribe. Con `reemplazar`, las unidades que la planilla no menciona se borran; sin él se dejan, que es lo normal cuando la inmobiliaria manda solo las torres que cambiaron.
- Las tipologías que la planilla nombra y no existen se crean solas, con los dormitorios y baños leídos del propio código (`2D/2B`). Borrar una tipología deja sus unidades sin tipología (`ON DELETE SET NULL`), no las borra.
- La ficha pública del proyecto muestra la tabla de tipologías y las unidades publicadas (`TablaTipologias`), y el precio del encabezado sale como «Desde UF …».
- La migración es `db/migrations/20261120_unidades.sql`, y el mismo bloque está en `db/schema.sql` para bases nuevas. **Aplicarla a la D1 real antes de pushear**: las consultas nombran sus columnas.

## Fichas comerciales

- En `/panel/propiedades/<id>/ficha/comercial`, al lado de la ficha técnico-legal (`/ficha`). Es un PDF A4 de venta o arriendo armado solo con los datos públicos del aviso y sus fotos (hasta 12).
- **`ficha-comercial-contenido.ts` decide qué muestra cada ficha.** Es puro, sin Next, Cloudflare ni base: la vista previa del panel corre en el navegador y usa exactamente lo mismo que el PDF, así nunca se separan.
- La ficha se adapta a la propiedad: los cuatro pilares de la portada y el orden de los datos salen de `tipo` (una casa muestra terreno, una oficina m² y piso, un departamento dormitorios y superficie); la banda de precios sale de `operacion` (venta: valor, valor por m² y dividendo referencial con pie 20%, 25 años y tasa 4,1%, los mismos supuestos del simulador público; arriendo: canon, gastos comunes y total mensual), y `condicion: nuevo` cambia la bajada, la nota y el cierre.
- `bloquesDescripcion` separa en párrafos, subtítulos, datos y viñetas la descripción pegada que traen los avisos importados, sin reescribir el texto. `avisosFicha` cruza las superficies que menciona el texto con las registradas y lista lo que falta; se muestra **solo en el panel**, nunca en el PDF.
- El panel ajusta por descarga el titular, la bajada y los destacados de la portada. Viajan en el `POST` del endpoint y **no se guardan en ninguna parte**: el `GET` sigue devolviendo la ficha tal cual está el aviso.
- **Mapa de ubicación:** teselas de OpenStreetMap (3×3, zoom 16) dibujadas una al lado de la otra dentro del PDF, con el pin en vectores; sin clave de API ni composición de imágenes. `ficha-mapa-cuadricula.ts` tiene la geometría (la usa también la vista previa) y `ficha-mapa.ts` la descarga: valida la firma PNG real de cada tesela, acota el peso y nunca lanza; si falla más de la mitad, la ficha sale sin esa página. La atribución a OpenStreetMap es obligatoria y va en el PDF y en el panel.
- Las fichas de las propiedades sin `latitud` y `longitud` salen sin mapa; el panel lo avisa.

## Drive interno

- En `/panel/drive`. Fotos, videos y documentos del equipo en el mismo bucket R2 de las fotos, bajo `drive/<usuario>/`. Cada usuario sube a su carpeta y todos ven y descargan todas. Borra el dueño o un administrador.
- Carga masiva: se arrastran archivos o se elige una carpeta entera (conserva la ruta en el nombre), y se suben de a 3 con barra de avance, reintentos y cancelación.
- Todo se sube por partes de 10 MiB (multipart de R2), también lo chico. Cloudflare corta los pedidos de más de 100 MB; con partes, un archivo de hasta 2 GB sube igual. R2 exige 5 MiB mínimo por parte, salvo la última, y hasta 10.000 partes.
- Las partes y las descargas las atiende `worker.ts` sin copiar los bytes en JavaScript: en el plan gratis de Workers cada pedido tiene 10 ms de CPU. Probado en workerd con un archivo de 25 MB: subió en 3 partes y bajó idéntico.
- La descarga entrega rangos (206), para adelantar videos sin bajarlos enteros.
- **Cuota: 8 GiB por defecto**, para quedar dentro de los 10 GB gratis de R2 al mes, que cubren toda la cuenta. Se cambia con la variable `DRIVE_CUOTA_GB` del Worker, sin tocar código. Pasado el plan gratis, cada GB cuesta US$ 0,015 al mes; subir y bajar no cobra transferencia.
- La cuota se reserva al empezar la subida, en una sola sentencia SQL, así que dos subidas en paralelo no pueden pasarse entre las dos. Las subidas abandonadas hace más de un día se abortan y liberan su espacio.
- Tipos aceptados por extensión, que decide el Content-Type con que se sirve: imágenes, videos, PDF, Office, CSV, TXT, ZIP, DWG y KMZ. Nada de HTML, SVG ni ejecutables. Fotos, videos y PDF se muestran; lo demás se descarga con una CSP `sandbox`.

## CRM

- En `/panel/crm` está la tabla con todas las propiedades y sus números: visitas web, interesados activos, llamadas, visitas físicas y el último contacto. Cada una abre su tablero en `/panel/propiedades/<id>/seguimiento`.
- El tablero es un kanban de interesados con siete etapas: Nuevo, Contactado, Visita agendada, Visitó, Negociación, Cerrado y Descartado. Las tarjetas se mueven con flechas, que también sirven en el celular.
- Cada interesado tiene un historial (`crm_actividades`) con llamadas, visitas físicas, mensajes y notas. Quién lo registró sale de la sesión. Mover una tarjeta deja también un registro de tipo `etapa`.
- «Último contacto» es la llamada, visita o mensaje más reciente. Las notas y los cambios de etapa no cuentan.
- Una solicitud desde el formulario de una ficha entra sola como tarjeta Nuevo, con una primera nota que dice si pidió información o una reunión, más su mensaje (`interesadoDesdeSolicitud`). El `UNIQUE` de `solicitud_id` evita duplicarla. Si el paso al CRM falla, la solicitud igual queda guardada.
- Todo el equipo ve y edita. Borra un interesado quien lo agregó o un administrador, y su historial cae con él. Borrar la propiedad borra su CRM.
- En la bitácora van solo los ids, nunca el nombre ni el teléfono del cliente.

## Tareas

- En `/panel/tareas`: un kanban con tres columnas, Por hacer, En curso y Hecha, y dos vistas, Mis tareas y Todas.
- Cada tarea tiene título, detalle, responsable (o sin asignar), fecha límite opcional y puede quedar ligada a una propiedad o a un interesado del CRM. Si viene un interesado, la propiedad se toma de él.
- Desde la tarjeta de un cliente en el CRM se crea una «tarea de seguimiento» a nombre de quien la crea, y ahí mismo se ven las abiertas de ese cliente.
- Vencida es la que no está hecha y cuya fecha ya pasó en hora de Chile. Se marca en terracota, y el inicio del panel muestra cuántas pendientes y vencidas tiene cada persona.
- Las hechas hace más de 30 días salen del tablero, pero no se borran. Borrar una tarea lo puede hacer quien la creó o un administrador. Borrar la propiedad o el interesado deja la tarea, sin el enlace.

## Cabeceras de seguridad

- Se definen en `headers()` dentro de `next.config.ts`, no en un middleware: `proxy.ts` solo tiene soporte experimental y sin mantención en OpenNext.
- Las páginas llevan CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` y `Cross-Origin-Opener-Policy`. La API lleva una CSP de `default-src 'none'` con `sandbox`, más `no-store` y `Cross-Origin-Resource-Policy`.
- El patrón `/:ruta((?!api/).*)` existe para que la API no reciba dos CSP; si recibe dos, el navegador aplica la intersección y rompe cosas.
- `script-src` necesita `'unsafe-inline'`: Next inyecta el payload RSC en scripts inline y sin middleware no hay nonce por request. La CSP igual bloquea scripts de terceros (salvo Turnstile y Cloudflare Web Analytics), iframes ajenos (salvo Turnstile y Google) y `form-action` fuera del sitio.
- Cloudflare inyecta el beacon de Web Analytics en cada página: `script-src` permite el host `https://static.cloudflareinsights.com` entero, porque la ruta del script cambia con cada versión (`/beacon.min.js/v…`) y una ruta fija dejaría de calzar. Las mediciones van a `/cdn-cgi/rum` del mismo sitio; `connect-src` suma `https://cloudflareinsights.com` por si algún día se pega el snippet a mano.
- **HSTS y `upgrade-insecure-requests` solo si `WORKERS_CI=1` o `COTA_HSTS=1`.** El primero lo pone Cloudflare Workers Builds en cada build suyo, así que el sitio sale con HSTS sin depender de que alguien configure una variable; el segundo queda para forzarlo desde otro lado. En localhost dejarían el origen pineado a https y romperían cualquier otro servidor local por http. Las cabeceras se fijan al compilar, así que la variable tiene que estar puesta ya en el `npm run build`.
- `public/_headers` cubre los archivos estáticos, que sirve Workers Assets sin pasar por el Worker.
- `img-src` permite `https://tile.openstreetmap.org`, de donde salen las teselas del mapa. Es el único origen externo de imágenes.
- `frame-src` permite `https://www.google.com` por el mapa de la oficina en `/contacto` (`mapaEmbed` en `site.ts`). El embed usa `https://www.google.com/maps?...&output=embed`, sin clave de API; si se cambia a `maps.google.com` redirige y hay que sumar ese origen.
- `robots.txt` cierra el sitio entero (`Disallow: /`) cuando el host no es el dominio público, para que los buscadores no indexen la dirección `…workers.dev`. Se abre solo cuando `cotaclara.cl` apunte al Worker.
- Al tocar la CSP hay que probar en el navegador, no solo con curl: una directiva de más no cambia los códigos HTTP, pero rompe la página en silencio.

## Caché de borde

- **El 503 intermitente del sitio era el techo de 10 ms de CPU por pedido del plan gratis de Workers.** Se midió el 8 de diciembre de 2026 con `wrangler tail` y la API GraphQL de Cloudflare: los pedidos con `status = exceededResources` mueren en **exactamente 10.000 µs** (`durationP50 = 0.01`, clavado), mientras los que pasan gastan 25–120 ms. En 24 horas hubo 54 cortes (error 1102), todos en minutos con pedidos seguidos.
- **El corte no es por página, es por script y sostenido.** Cloudflare deja pasar la ráfaga cuando hay capacidad libre y recorta cuando la carga no para: en las pruebas también cayó `/acceso`, que cuesta 10 ms y cabe de sobra — pagó el presupuesto que quemaron las otras. Por eso la salida no es optimizar una página sino dejar de renderizar.
- **La capa vive en `worker.ts`, con la decisión en `src/lib/cache-borde.ts`.** La respuesta de un Worker no la cachea Cloudflare sola: hay que usar la Cache API (`caches.default`), y eso es lo que hace. Un acierto no llama al Worker de OpenNext, así que no gasta CPU.
- **Se cachea una lista cerrada y nada más** (deny por defecto): `/`, `/propiedades`, `/proyectos-de-inversion`, `/retail`, `/comercial`, `/oficinas`, `/contacto`, `/sitemap.xml`, `/robots.txt`, más los prefijos `/propiedades/` y `/servicios/`, más `/fotos/`. El panel, `/acceso`, la API y el Drive quedan fuera.
- **Cuatro exclusiones, todas necesarias:** solo `GET`; nunca un pedido RSC (`?_rsc=`, o las cabeceras `rsc` / `next-router-prefetch` / `next-router-state-tree`), porque esa respuesta no es el HTML y servirla en su lugar rompe la navegación del cliente; nunca con la cookie `cota_sesion`, para que una respuesta del panel no pueda quedar guardada por un error de ruta; y nunca una respuesta que no sea 200 o que traiga `Set-Cookie`.
- **Las páginas llegan del render con `private, no-cache, no-store`**, que es lo que Next pone en todo lo dinámico. La capa lo pisa con `public, max-age=0, s-maxage=60`: la política la decide la lista de rutas, no el framework. `max-age=0` deja la caché del navegador fuera, así que el minuto de desfase es solo del borde. Las fotos conservan su `public, max-age=31536000, immutable`, porque su clave en R2 lleva timestamp y uuid y nunca hay que invalidarla.
- **La llave descarta la query de las páginas.** Ninguna página pública la lee en el servidor: el enlace del broker (`?b=`) y los filtros del listado los resuelve el navegador. Así una campaña con `?utm_…` no multiplica las entradas ni vuelve a pagar el render en cada variante. Las fotos sí guardan `?w=`, que sí cambia la respuesta. El host va en la llave, porque la vista previa al compartir se arma con el host de la visita.
- También se le saca el `Vary: rsc, next-router-…` a la copia guardada: ahí nunca entra un pedido RSC, así que no hay variantes y el Vary solo confundiría el calce.
- La respuesta lleva `X-Cota-Cache: HIT` o `MISS`. Es la forma de comprobar que funciona: `curl -sI https://www.cotaclara.cl/comercial | grep -i x-cota-cache`, dos veces.
- **El contador de visitas no se ve afectado**: lo avisa el navegador con un `POST /api/visitas`, que no pasa por la caché.

## Pruebas

- `npm test` corre la suite una vez; `npm run test:watch` la deja mirando los archivos. El workflow de GitHub la corre en cada push, pero no frena el deploy: ver la sección de stack.
- Vitest con `@cloudflare/vitest-plugin`, así que **corren dentro de workerd**, el mismo runtime del deploy, con una D1 de miniflare. Por eso PBKDF2, `crypto.subtle` y las consultas se prueban contra las APIs reales.
- La configuración va en `vitest.config.mts`. Tiene que ser `.mts`: el plugin es solo ESM y con `.ts` Vite lo carga con `require` y falla.
- No lee `wrangler.jsonc` (`config: false`): así las pruebas nunca tocan la base ni el bucket reales. Declara su propia D1 y su propio R2.
- `tests/esquema.ts` aplica `db/schema.sql` y vacía las tablas antes de cada prueba. Lee el esquema de verdad, no una copia: si una migración rompe una consulta, se cae la suite.
- Las pruebas que tocan la base reemplazan `@/lib/db` con la D1 y el R2 de miniflare. Es la única forma de probar esos módulos sin el contexto de Cloudflare.
- Los route handlers se prueban llamándolos directo con un `Request` armado a mano: son funciones que reciben un `Request` y devuelven un `Response`, no hace falta levantar Next. `tests/sesion.ts` arma la cookie de sesión sin pasar por el login.
- Cubren `src/lib`: RUT y contraseñas (`crypto`), firma real de las imágenes y claves de R2 (`imagenes`), límites del formulario (`validar-propiedad`), filtros y orden del listado (`filters`), formatos en es-CL (`format`) y el inventario sobre D1 (`propiedades`).
- Y los endpoints: login con bloqueo por intentos y freno por IP, cambio de clave, logout, alta, baja y cambio de rol de usuarios, CRUD de propiedades, subida y borrado de fotos, reordenar, y la entrega desde R2 en `/fotos`.
- También la baja lógica de una propiedad: que borrar la despublique y conserve sus fotos, que salga del sitio y del listado corriente del panel, que reactivarla la deje en BORRADOR, que no se pueda dar de baja ni reactivar dos veces, que una de baja no se pueda publicar, y el borrado definitivo con sus dos frenos (solo ADMIN y solo si ya está de baja).
- También el Drive: subida por partes de punta a punta contra el R2 de miniflare, cuota y su reserva, limpieza de abandonadas, permisos de subida y borrado, tipos rechazados, rangos y cabeceras de descarga.
- También el contador de visitas: qué cuenta y qué no, el día en hora de Chile y el tope diario.
- También la caché de borde (`tests/cache-borde.test.ts`): qué rutas entran y cuáles no, las exclusiones de RSC y de sesión, la normalización de la llave, qué respuestas se pueden guardar y que el `no-store` de Next quede pisado sin perder las cabeceras de seguridad. El módulo es puro, así que se prueba sin tocar `caches.default`.
- También las tareas: validación, enlace al interesado, Hecha con su fecha, las viejas fuera del tablero, pendientes y vencidas, y permisos de borrado.
- También el stock por unidades: el lector de planillas (números a la chilena, encabezados sucios, filas repetidas o sin precio), el precio «desde» y su recálculo, los rangos del resumen, el cambio de estado en lote, la importación repetida sin duplicar, la vista previa que no escribe, lo que el sitio no publica y el borrado en cascada. Más sus endpoints: permisos, unidad de otro proyecto, estados inválidos y la importación de punta a punta.
- También el rol BROKER (`tests/broker.test.ts`): el código y su normalización, que se asigne una sola vez, que solo resuelva si es de un broker activo, que la solicitud con código quede a su nombre y sin código no, que cada broker vea solo las suyas (lista y contador), los 403 en propiedades, CRM y solicitudes, que sí cree tareas, y que crear o ascender a broker le deje su código.
- También el CRM: etapas y su registro, resumen y último contacto, entrada desde el formulario sin duplicar, permisos de borrado y borrado en cascada.
- También el formulario de contacto: que la solicitud quede guardada aunque el correo falle o no esté configurado, que solo avise del error cuando no quedó en ninguna parte, el tope por conexión, la confirmación a la persona (cuándo sale, su tope por correo, que no repita lo escrito, que lleve las vías de contacto y las propiedades sugeridas), el contador de sin responder, la respuesta y el borrado desde el panel. Y las sugeridas en sí: la comuna antes que la línea, sin la consultada, sin borradores ni dadas de baja, con foto primero y las destacadas cuando no hay ficha. Ahí el correo va mockeado, igual que Turnstile en el login. `correo.test.ts` prueba lo que se le pide a Resend (con `fetch` reemplazado) y cuándo cae a SMTP.
- Turnstile va mockeado en las pruebas del login: sale a pedirle el veredicto a Cloudflare. Lo que se prueba es que el login lo respete.
- Lo que no cubren: los componentes, los Server Components del panel (`guardias.ts`), la entrega real de Resend o del SMTP y la propia llamada a Turnstile.

## Contenido de ejemplo (reemplazar antes de publicar)

- **Propiedades:** las 59 publicadas son avisos ajenos con sus fotos: 27 de la lista MQ y 32 anteriores (los 20 importados de Palma Fuentes, de los que 19 conservan sus fotos originales, más los cargados después). Hay que confirmar que existe autorización para publicarlos y revisar que cada aviso siga vigente. Los de MQ se revisaron uno a uno contra `mqasset.cl` el 30 de noviembre de 2026; los demás no se revisan desde que se cargaron.
- **Contacto:** desde el 17 de noviembre de 2026 `site.ts` tiene los datos reales: teléfono y WhatsApp +56 9 4001 2319, `contacto@cotaclara.cl` y la oficina en Av. Manquehue Norte 882, Edificio Spot Residence Manquehue, Las Condes. `/contacto` muestra esa oficina en un mapa de Google, el pie enlaza la dirección a Google Maps y el JSON-LD de la portada lleva la dirección. Falta confirmar el horario, que sigue siendo el de ejemplo **y que ahora sale en la confirmación que recibe cada persona que llena un formulario**. `site.url` es `https://www.cotaclara.cl`.
- **Honorarios:** los de `services.ts` son referenciales; hay que confirmarlos con el cliente.
- **Formulario de la ficha:** el propósito de cada ficha es que pidan información o agenden una reunión. La cabecera lleva los botones «Pedir información» (`#solicitar`) y «Agendar una reunión» (`#solicitar-reunion`, que además marca esa opción); los dos bajan al formulario «¿Te interesa esta propiedad?» de la columna, que tiene esas dos opciones (`motivosFicha` en `src/data/properties.ts`) y pide fecha solo para la reunión. Va con variante `visita` (por la CHECK de la tabla) y el motivo en `motivo`; el servidor deja como «Pedir información» cualquier motivo que no sea uno de los dos. El aviso a `contacto@` lleva el nombre, el precio y los enlaces a la ficha y a su seguimiento en el panel, leídos de la base con el slug (`publicadaParaAviso`), nunca de lo que mandó el navegador; la confirmación a la persona nombra la propiedad y enlaza la ficha. Si la propiedad no está publicada, el lead llega igual, solo con el slug.
- **Leads:** `api/contacto` valida nombre, email, el consentimiento `acepto` y el honeypot `empresa`. **Primero guarda la solicitud en la tabla `solicitudes` y después intenta el aviso por correo** (`src/lib/leads.ts`, por Resend): el correo es solo el aviso, el registro es la base. Responde `ok` si quedó guardada o si el correo salió; recién si fallan las dos cosas responde 503 o 502. **Salen dos correos, en paralelo:** el aviso con todos los datos a `informaciones@cotaclara.cl` para los formularios de contacto y las fichas de propiedades, y a `LEADS_TO` o `site.email` para tasaciones, con Reply-To a la persona; y una confirmación a la persona («Tu solicitud fue ingresada con éxito»), desde `info@` con Reply-To a `contacto@` y `Auto-Submitted: auto-generated`. La confirmación solo sale si la solicitud quedó guardada, no repite nada de lo escrito salvo un primer nombre de solo letras (para que nadie use el formulario de relevo de spam hacia terceros), y se corta pasadas 3 solicitudes al mismo correo en 24 horas.
- **Qué lleva la confirmación**, además del acuse: una cabecera de marca (banda azul con el símbolo del logo y el nombre), las vías para apurar la respuesta (WhatsApp enlazado, teléfono, correo, horario y la oficina con enlace al mapa, todo desde `site.ts`) y hasta tres propiedades sugeridas con foto, precio y enlace. Las sugeridas salen de `sugeridasParaCorreo()` (`propiedades.ts`): con una ficha consultada son las de su misma operación y de su comuna o su misma línea, prefiriendo la comuna y después el tipo; sin ficha (contacto y tasación) son las destacadas. Primero las que tienen foto. Si esa consulta falla el correo sale igual, sin ellas. Nada de esto va en el aviso al equipo, que sigue siendo la tabla de datos pelada.
- **El logo de los correos es un PNG**, no el SVG del sitio: los clientes de correo no soportan SVG. Lo genera `node scripts/logo-correo.mjs` en `public/images/correo/`, dibujando las mismas tres formas de `Logo.tsx` (el anillo abierto, la cruz y el cuadrado) sin rasterizador externo. El archivo se commitea; no se rehace en cada build. Si el cliente bloquea las imágenes la banda azul y el nombre escrito igual se ven. `public/_headers` le abre `Cross-Origin-Resource-Policy` a esa carpeta, porque quien la pide es otro origen; el resto de los estáticos sigue en `same-origin`. Si falla, la persona igual recibe `ok`. Las solicitudes se ven, se responden con nota interna y se borran en `/panel/solicitudes`. El panel muestra cuántas esperan respuesta (estado `pendiente` o `error`): un contador junto a «Solicitudes» en la barra y un aviso en el inicio. Tope contra el abuso: 5 por conexión y 100 en total cada diez minutos; pasado eso responde 429 y no guarda. En el log van el id y el estado, nunca los datos de la persona. La ip de cada solicitud se borra pasado un día, aprovechando cada solicitud nueva. El correo necesita `RESEND_API_KEY` y `LEADS_FROM`: en `.env.local` para desarrollo y como secretos del Worker en producción.

## Pendientes sugeridos

1. **Faltan 5 de las 32 unidades comerciales de la lista MQ.** Son los kioscos 2, 4 y 5 de Maipón 850, Chillán, que la planilla deja sin m² y sin aviso (el 4 tampoco trae precio y el 5 lo trae en pesos, no en UF); el local 16 de la misma dirección, que figura RESERVADO; y Matucana 779, que está DISPONIBLE pero sin canon. Las otras 27 ya están publicadas.
2. **Las 18 unidades residenciales de la misma lista MQ tampoco están cargadas**: departamentos y estudios en arriendo, 8 DISPONIBLE, 6 RESERVADO y 4 en OBRAS. Irían a Retail.
3. **Primer ingreso del administrador** (16.367.941-8) y cambio de su clave inicial. Mientras no entre, la cuenta tiene una clave que se deduce del RUT.
4. **Confirmar el horario de `site.ts`**, que sigue siendo el de ejemplo y desde el 1 de diciembre de 2026 sale en la confirmación que recibe cada persona que llena un formulario. Es lo único de ejemplo que hoy le llega a un cliente.
5. **Google**: crear el Perfil de Empresa de Google con la misma dirección y teléfono de `site.ts`, y dar de alta el dominio en Search Console para enviarle `https://www.cotaclara.cl/sitemap.xml`. Las dos cosas las hace el dueño desde su cuenta de Google.
6. **Confirmar la autorización** para publicar los avisos y las fotos, tanto los de Palma Fuentes como los de MQ Asset.
7. Confirmar que `robots.txt` permite indexar solo los dominios públicos y mantiene cerrado `workers.dev`.
8. Honorarios de `services.ts`: confirmarlos con el cliente.
9. Las pruebas cubren `src/lib` y los endpoints; los componentes y las páginas siguen verificándose a mano.