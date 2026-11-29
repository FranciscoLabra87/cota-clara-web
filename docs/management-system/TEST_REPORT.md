# Informe de verificación

## Pruebas automatizadas

| Comprobación | Resultado |
| --- | --- |
| Línea base con `npm test` | 471 pruebas en 37 archivos. |
| `npm test -- --maxWorkers=2` | 503 pruebas en 42 archivos, todas aprobadas. |
| TypeScript del contenido preparado para commit | `tsc --noEmit --incremental false` aprobado en una copia del índice Git, sin depender de otros cambios locales. |
| `npm run build` | Next.js y el Worker de OpenNext se compilaron correctamente. |
| D1 y SQLite | El esquema nuevo se ejecutó en D1 local. Las dos migraciones se reaplicaron en una copia aislada del esquema anterior. Se conservaron la ficha existente, el precio y el estado, con claves foráneas válidas. |
| Lint | El repositorio carece de un script de lint. Se ejecutó `git diff --cached --check` para comprobar el parche. |

Las 32 pruebas nuevas incluyen autenticación, CSRF, roles, versiones, concurrencia y reintentos, reasignación de avisos manuales, búsquedas con tildes, contratos de muestras, orden de fotos y horario de verano de Santiago. El ensayo de un PDF existente agotó su tiempo en una ejecución concurrente con el build. La suite final con dos workers pasó completa.

## Navegador

Playwright con Chromium sobre el Worker compilado y bindings D1/R2 locales aislados. Se verificó el recorrido con dos usuarios sintéticos, ADMIN y EDITOR.

- Redirección a acceso y respuesta 401 de API sin sesión. Inicio de sesión, navegación y permisos de escritura por rol.
- Alta en el inventario, carga de foto, publicación local, ficha pública, listado, sitemap y contacto.
- Difusión desde la ficha, ensayo de ChilePropiedades, descarga XML, ZIP de fotos y registro de una URL sintética de Marketplace.
- Creación editorial desde el formulario, uso de una foto del inventario, programación en UTC por destino y cancelación parcial. Rechazo de escritura desde origen ajeno.
- Revisión de Difusión y Meta en Chromium a 375 y 1440 px, sin desborde horizontal. Prueba adicional de título largo en Difusión a 375 px.

## Verificación externa pendiente

Quedan por verificar la homologación de cuentas y contratos activos, estados remotos, programación autónoma, estadísticas, mensajes y campañas. Los ensayos fueron locales, con datos sintéticos y sin secretos de proveedores. La verificación se realizó en una base local aislada del inventario de producción.
