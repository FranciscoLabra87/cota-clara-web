# Verificación de staging y recuperación

1. Ejecutar `npm test`, `npx tsc --noEmit` y `npm run build` con la rama revisada. GitHub Actions también ejecuta pruebas y build.
2. Preparar un entorno aislado con D1 y R2 de pruebas. Aplicar sobre una copia las migraciones de gestión y verificar la restauración del respaldo antes de habilitar los módulos. [Recuperación de D1](https://developers.cloudflare.com/d1/reference/time-travel/).
3. Probar inicio de sesión, clave temporal, acceso directo sin sesión, permisos ADMIN/EDITOR, sitio público, ficha, buscador y APIs de gestión.
4. Habilitar cada módulo en staging de forma independiente. Revisar con una ficha de ejemplo y sin secretos de proveedores.
5. Publicar o habilitar en producción solo con autorización del propietario. Si un proveedor autoriza una prueba posterior, asignar una cuenta y una ficha de prueba y separar la activación del conector del despliegue de código.

## Rollback

Desactivar primero `GESTION_DIFUSION_HABILITADA` y `GESTION_META_HABILITADA`. Las pantallas y API quedan cerradas y se conservan borradores, agenda, bitácora y revisiones. La migración agrega tablas independientes, así que una revisión compatible del código puede revertirse conservando los datos.

En una conexión futura, pausar consumidores antes de revertir código y conservar trabajos, IDs remotos y estados observados. Revisar campañas activas y avisos remotos con sus responsables antes de cualquier acción de retiro. Ejecutar una restauración de datos solo con un procedimiento ensayado y autorizado.
