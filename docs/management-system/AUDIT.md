# Auditoría del Acceso Corporativo

Revisión del repositorio al 28 de noviembre de 2026.

| Área | Hallazgo |
| --- | --- |
| Aplicación | Next.js 16.4.6, React 19, TypeScript y App Router. CSS por bloques y tipografías locales. |
| Acceso | `/acceso` autentica por RUT y contraseña. `/panel` usa la sesión existente en D1. Hay roles ADMIN y EDITOR y cambio obligatorio de clave temporal. |
| Inventario | D1 ya contiene `propiedades`, `propiedad_fotos`, `tipologias` y `unidades`. La ficha pública, el buscador y el panel comparten inventario. |
| Estados | El estado del aviso local es BORRADOR/PUBLICADA. El stock de proyectos tiene disponibilidad por unidad. La fecha de revisión comercial de la ficha y la entrega estimada se introdujeron en el trabajo previo del repositorio. |
| Medios | R2 sirve las fotos por `/fotos/`. El Drive usa el mismo bucket y un prefijo reservado con control de acceso en el Worker. |
| Infraestructura | OpenNext empaqueta Next para Cloudflare Workers. El Worker delega las rutas de la aplicación a OpenNext y sirve rutas específicas de archivos. Wrangler declara D1, R2, assets e imágenes. |
| CI | GitHub Actions prueba y compila. Cloudflare Workers Builds es el flujo de publicación configurado por el equipo. |
| Pruebas | Vitest con workerd, D1 y R2 locales. Se ejecutaron 471 pruebas de línea base, TypeScript y el build de OpenNext. El repositorio carece de un script de lint. |

El esquema representa una sola organización con inventario compartido. Una separación por empresas requerirá un diseño de membresías y autorización por fila antes de abrir el sistema a otra corredora.

La revisión empezó en `codex/plan-arriendos` con cambios locales en páginas públicas, inventario y estilos. La rama `codex/cota-clara-management-system` conservó el estado de trabajo. La línea base se midió sobre ese estado.

La inspección local confirmó los bindings declarados. El estado de backups productivos, los permisos de cuentas externas y la topología del staging remoto siguen pendientes de validación por sus titulares. Los nombres de configuración están en [Entorno](ENVIRONMENT.md).
