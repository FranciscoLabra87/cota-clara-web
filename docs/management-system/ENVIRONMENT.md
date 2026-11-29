# Entorno del sistema de gestión

## Configuración

| Variable o binding | Uso |
| --- | --- |
| `DB` | Binding D1 existente con inventario, sesiones y tablas de gestión. |
| `FOTOS` | Binding R2 existente con fotos de inventario. |
| `GESTION_DIFUSION_HABILITADA` | Con el valor literal `true` habilita Difusión interna. |
| `GESTION_META_HABILITADA` | Con el valor literal `true` habilita el calendario editorial y ensayos. |

Los interruptores son configuración de servidor. Para `npm run dev` pueden definirse en `.env.local` o en el entorno de arranque. Para Wrangler Preview usar variables de entorno del Worker o `.dev.vars`, según el entorno. La ausencia de la variable deja el módulo deshabilitado. Las cuentas externas no tienen bindings ni secretos consumidos en esta entrega. Para los nombres de credenciales requeridas antes de conectar, consultar [Portales](PORTAL_INTEGRATIONS.md) y [Meta](META_SETUP.md).

## Base local

En una base nueva, ejecutar `npm run db:local-schema`. En una base local existente, aplicar solo las migraciones pendientes, en el orden de fecha:

```powershell
npx wrangler d1 execute cota-clara-db --local --persist-to .wrangler/state --file db/migrations/20261128_gestion_difusion.sql
npx wrangler d1 execute cota-clara-db --local --persist-to .wrangler/state --file db/migrations/20261129_gestion_meta.sql
$env:GESTION_DIFUSION_HABILITADA = 'true'
$env:GESTION_META_HABILITADA = 'true'
npm run dev
```

El inventario del trabajo previo requiere su propia migración de disponibilidad al abrir una base que todavía carezca de esos campos. En una base nueva y vacía, crear un administrador local con el procedimiento de acceso descrito en el repositorio. Iniciar sesión en `/acceso`, cambiar la clave temporal y abrir **Publicaciones** en el panel. Esa sección muestra la disponibilidad de Difusión y Meta en el entorno actual.
