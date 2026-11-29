# Bitácora SEO · cotaclara.cl

Plan vigente: `PLAN-SEO.md` (auditoría del 29 de noviembre de 2026, puntaje 60/100).

## Notas de ejecución

- **Rama:** el plan pide `seo/mejoras-auditoria`, pero esta sesión en la nube solo puede pushear a `claude/cotaclara-seo-plan-5eyra9`. Se trabaja ahí, con un commit por fase.
- **Plugins:** esta sesión sí carga `searchfit-seo` y `marketing`, así que no se copiaron las skills de SearchFit a `.claude/skills/`.
- **Código base:** la primera copia del repo estaba en `8dc17f2`, que no tiene `/comprar`, `/arriendos`, `/vender-y-tasar`, `/privacidad`, `/terminos` ni `/cookies`, aunque el sitio en vivo sí las tiene. El `main` de GitHub va más adelante. Se espera a bajarlo antes de tocar código.

## Fase 0: preparación

- [x] Agentes del proyecto: `.claude/agents/seo-verifier.md` y `.claude/agents/seo-copywriter.md` (Anexo A).
- [x] `PLAN-SEO.md` en la raíz.
- [ ] Sección SEO en `CLAUDE.md` (Anexo B): pendiente hasta tener el `main` actual, para no pisar cambios.
- [ ] Mapa del repositorio: pendiente hasta tener el `main` actual.
- [ ] `seo-auditor` sobre el código: pendiente hasta tener el `main` actual.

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
