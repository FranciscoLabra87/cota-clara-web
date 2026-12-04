# Cota Clara · Sitio web

Sitio de Cota Clara, Patrimonio Inmobiliario: corretaje, tasaciones, asesoría y gestión de patrimonio.

Next.js 16 (App Router) + TypeScript, Cloudflare D1 para el inventario y R2 para las fotos. CSS propio con metodología **BEM** y layouts con **Flexbox**, sin frameworks de estilos.

## Cómo correrlo

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start   # producción
```

Requiere Node 20.9 o superior.

## Páginas

| Ruta | Contenido |
| --- | --- |
| `/` | Portada: buscador, servicios, propiedades destacadas, informe de valor, tasación, proceso, comunas, preguntas y contacto |
| `/propiedades` | Listado con filtros (operación, tipo, comuna, dormitorios, precio y orden), sincronizados con la URL |
| `/propiedades/[slug]` | Ficha: galería con visor, características, ubicación, simulador de dividendo para ventas en UF y formulario de visita |
| `/servicios/[slug]` | Corretaje, tasaciones, asesoría y gestión patrimonial |
| `/contacto` | Formulario, canales y privacidad |
| `/panel/crm` | Registro interno de interesados, ficha de contacto y seguimiento. Incluye la vista por propiedad |
| `/panel/agenda` | Eventos del equipo con hora de Chile y archivo de calendario con aviso 24 horas antes |

## Estructura

```
src/
  app/            páginas, layout, API de contacto, sitemap y robots
  components/     componentes compartidos del sitio
    panel/        navegación, sesión y controles de Corporativos
  features/
    crm/          componentes y estilos del CRM, filtros, modelo y acceso a D1
    agenda/       componentes y estilos de Agenda, modelo, acceso a D1 y calendario
  data/           contenido de marca, tipos y servicios
  lib/            consultas a D1, fotos R2, formato de precios y filtros
  styles/
    tokens.css    colores, tipografías y espacios de la guía de identidad
    base.css      reset y utilidades mínimas
    blocks/       un archivo por bloque BEM
```

## BEM

- Bloque: `.property-card` · Elemento: `.property-card__price` · Modificador: `.badge--venta`.
- Selectores planos, sin anidar ni usar IDs. Los estilos compartidos viven en `src/styles/blocks/` y los de CRM y Agenda en `src/features/<módulo>/estilos/`. Se importan en `src/app/globals.css`.
- Los valores salen de `tokens.css` (`--color-petroleo`, `--color-terracota`, `--ff-display`…).

## Identidad

- Azul petróleo `#0B2F4A`, terracota `#C65A32`, gris claro `#E6E6E6`, carbón `#222222`, blanco.
- Para botones con texto blanco se usa `--color-terracota-600` (`#B4502B`), un tono más profundo del terracota que cumple el contraste mínimo de accesibilidad (4,5:1).
- Montserrat (títulos y logotipo) y Source Sans 3 (textos), incluidas en `src/app/fonts` con licencia OFL.

## Inventario importado

El 12 de noviembre de 2026 se capturaron 20 avisos públicos de [Corredora Palma Fuentes](https://www.corredorapalmafuentes.cl/): 17 ventas y 3 arriendos. El origen verificable está en `db/palma-fuentes-source.json`; `db/import-palma-fuentes-images.json` registra las 348 fotos de sus galerías, sus URL y hashes. El SQL de importación se genera con `python scripts/generar-import-palma-fuentes.py --verify-images` cuando las fotos descargadas están en `.wrangler/state/palma-fuentes/`.

Para una base nueva, ejecuta `npm run db:local-schema` o `npm run db:schema`. En una base anterior, aplica una vez `db/migrations/20261112_titulo.sql`. Después de subir las fotos al bucket R2 `cota-clara-fotos` con las claves del manifiesto, ejecuta `npm run db:local-seed` o `npm run db:seed`. La importación elimina los ocho avisos ficticios iniciales, es repetible y conserva los cambios posteriores de las fichas importadas.

Las direcciones del origen están truncadas; se publica la comuna sin inventar un sector. El aviso 202039 mezcla Valparaíso en el título y descripción con Concón en el texto de dirección. El proyecto 201760 ofrece varias tipologías y no tiene un programa único; los campos ausentes quedan sin mostrar. Verifica la vigencia y disponibilidad de cada aviso antes de operar con clientes.

Antes de usar el sitio para captar solicitudes, revisa el contacto y los honorarios en `src/data/site.ts` y `src/data/services.ts`, configura los secretos `RESEND_API_KEY` y `LEADS_FROM` para el envío de formularios y activa el dominio final. El valor actual de `site.url` apunta a `www.cotaclara.cl`.

## Migración del registro de interesados

En una D1 existente que ya tiene el CRM, aplica una vez la migración antes de publicar el panel actualizado.

```bash
npx wrangler d1 execute cota-clara-db --remote --file=db/migrations/20261203_leads.sql
```

Para una D1 local existente, usa `--local --persist-to .wrangler/state` en lugar de `--remote`. Una base nueva ya recibe el esquema actualizado con `npm run db:local-schema` o `npm run db:schema`.

## Agenda de Corporativos

En una base existente, aplica la migración de la agenda antes del despliegue. La migración agrega el desayuno del Edificio Don Claudio como primer evento.

```bash
npx wrangler d1 execute cota-clara-db --remote --file=db/migrations/20261203_agenda.sql
```
