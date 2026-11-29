# Seguridad y privacidad

| Riesgo | Control aplicado |
| --- | --- |
| Sesión ausente, revocada o temporal | Guardas de sesión y cambio obligatorio de contraseña en páginas y API. |
| Elevación de privilegios | Backend restringe los cambios de Difusión a ADMIN. Los permisos del inventario compartido se conservan. |
| CSRF | Cookies existentes `SameSite=Strict` y origen exacto requerido en escrituras de gestión. |
| Inyección | Consultas parametrizadas, texto de usuario renderizado por React y caracteres especiales escapados en XML. |
| Pérdida o duplicación de eventos | Transacciones D1, claves de solicitud y verificación de la versión o del último evento según el módulo. |
| Divulgación | XML privado limitado a fichas publicadas y a campos seleccionados. El flujo reutiliza fotos de inventario y excluye el contenido del Drive. |
| Falsa confirmación remota | El flujo editorial y las pruebas de portales tienen estados locales y no requieren almacenar tokens. |

El registro de Difusión conserva referencias de propiedad y actor. La programación conserva autoría, vínculo a fotos y fechas de ensayo. El equipo debe aprobar plazos de retención, reglas de exportación y borrado antes de sumar leads o mensajes. Ante una exposición, deshabilitar acceso al módulo, preservar evidencia mínima y registrar alcance, datos afectados y momento del incidente. Verificar la recuperación sobre una base aislada.

Los textos y pies de foto pueden contener información personal ingresada por el equipo. Antes de compartir archivos o contenido con terceros, revisar que correspondan al aviso y a la autorización del propietario. Para el futuro, validar las firmas de webhooks sobre el cuerpo recibido, controlar repetición de eventos y separar la recepción de la tramitación comercial. Guardar tokens cifrados por cuenta, rotar claves y limitar permisos de OAuth antes de activar conexiones.

La Ley 19.628 es el marco base para el tratamiento de datos personales. A la fecha de esta revisión, el nuevo plazo de entrada en vigor de las modificaciones de la Ley 21.719 es el **15 de octubre de 2027**, según la Ley 21.855 publicada el 23 de noviembre de 2026. La finalidad y la base jurídica de marketing requieren revisión propia antes de usar datos de contacto. [Ley 19.628](https://www.bcn.cl/leychile/navegar?idNorma=141599), [Ley 21.719 y disposiciones transitorias](https://www.bcn.cl/leychile/navegar?i=1209272), [Ley 21.855](https://www.bcn.cl/leychile/navegar?idNorma=1230520&idParte=10619184&idVersion=2026-11-23).
