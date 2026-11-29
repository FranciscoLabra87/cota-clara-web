# Habilitación de Meta

Fuentes oficiales revisadas el 28 de noviembre de 2026. El calendario editorial y los borradores del panel operan con datos locales. Las cuentas de Cota Clara, las credenciales y la entrega externa quedan pendientes de autorización y pruebas. Un borrador o horario en el panel representa una intención editorial.

## Activos y permisos

| Caso | Activo | Token y permisos para el flujo |
| --- | --- | --- |
| Publicar en Facebook | Página con la tarea `CREATE_CONTENT` asignada a la persona que autoriza | Token de Página con `pages_manage_posts`, `pages_read_engagement` y `pages_show_list`. [Page Feed](https://developers.facebook.com/docs/graph-api/reference/page/feed/) · [Page Photos](https://developers.facebook.com/docs/graph-api/reference/v23.0/page/photos) |
| Publicar con Instagram Login | Instagram profesional de empresa o creador. Esta modalidad admite una cuenta sin Página vinculada | Token de Instagram en `graph.instagram.com` con `instagram_business_basic` e `instagram_business_content_publish`. [Guía de publicación](https://developers.facebook.com/documentation/instagram-platform/content-publishing) |
| Publicar con Facebook Login for Business | Instagram profesional conectado a una Página | El flujo de publicación documenta token de Página en `graph.facebook.com`, `instagram_basic`, `instagram_content_publish` y `pages_read_engagement`. Confirma requisitos adicionales según la tarea asignada desde Business Manager. [Guía de publicación](https://developers.facebook.com/documentation/instagram-platform/content-publishing) |

La guía de publicación también enumera una modalidad Unified Login con token de usuario de sistema y un contrato de autenticación propio. Documenta la modalidad elegida en la cuenta y guarda el conjunto de permisos correspondiente. La documentación primaria identifica `v27.0` como la versión más reciente de Graph API al consultar. Fija explícitamente la versión efectiva tras verificar el producto y la app en staging. [Inicio de Graph API](https://developers.facebook.com/docs/graph-api/) · [Versionado](https://developers.facebook.com/docs/graph-api/guides/versioning/)

## Checklist de conexión

- [ ] Confirmar quién administra el Business Portfolio de Cota Clara, la Página y el Instagram profesional. Registrar en el inventario interno los identificadores de los activos autorizados.
- [ ] Crear la app de pruebas bajo administración de la empresa. Configurar producto, rol de prueba, URL de privacidad y mecanismo de eliminación de datos. Si se elige Facebook Login for Business para Instagram, verificar la vinculación Página–Instagram y la tarea asignada.
- [ ] Registrar callbacks HTTPS exactos por entorno. En el backend, vincular `state` de un solo uso a la sesión y al entorno, aplicar expiración y validar el retorno antes de intercambiar el código. Usar PKCE cuando la modalidad lo soporte y validar que el activo elegido está en el conjunto autorizado.
- [ ] Guardar tokens cifrados por cuenta y registrar los permisos concedidos, fecha de expiración y últimos resultados operativos. Desconectar, revocar, reconectar y rotar credenciales en staging antes del piloto.
- [ ] Probar con una cuenta y activos de prueba con roles asignados. La publicación en un activo de prueba de Meta es una acción externa y exige autorización. Para usuarios sin rol en la app, solicitar Advanced Access y App Review para los permisos requeridos y completar Business Verification si el panel lo exige. Preparar un video que muestre conexión, selección de activo, publicación y desconexión. [App Review](https://developers.facebook.com/docs/resp-plat-initiatives/app-review/introduction) · [Acceso y tratamiento de datos](https://developers.facebook.com/docs/resp-plat-initiatives/individual-processes/data-handling-questions/faqs)
- [ ] Persistir el identificador y el estado observado de cada destino. Verificar el enlace remoto, los permisos efectivos, la expiración y la retirada o salida manual que admite cada activo. Habilitar el primer uso real solo tras aprobación.

## Publicación y programación

- Facebook documenta `/{page-id}/feed` para texto o enlace y un recurso distinto para fotos. Las publicaciones de Página aparecen bajo la identidad del activo autorizado. Las acciones disponibles dependen del formato y los permisos. [Feed de Página](https://developers.facebook.com/docs/graph-api/reference/page/feed/) · [Fotos de Página](https://developers.facebook.com/docs/graph-api/reference/v23.0/page/photos)
- Instagram crea contenedores con `/{ig-id}/media` y publica con `/{ig-id}/media_publish`. Un carrusel referencia los contenedores de cada elemento en el orden elegido. Para fotos usa JPEG y una URL temporal accesible desde los servidores de Meta. Genera esa URL desde medios autorizados para promoción y pruébala con los parámetros verificados del formato. [Publicación de Instagram](https://developers.facebook.com/documentation/instagram-platform/content-publishing)
- Prepara los contenedores cerca de la fecha programada, pues pueden expirar en 24 horas sin publicarse. Guarda el ID del contenedor antes de confirmar la publicación y consulta `status_code` durante el procesamiento o ante una respuesta ambigua. La guía general y la de carruseles indican distintos límites de publicación en 24 horas. Verifica la cuota aplicable con `content_publishing_limit`, el formato y el activo antes de habilitar una tarea automática. [Publicación de Instagram](https://developers.facebook.com/documentation/instagram-platform/content-publishing) · [Consulta de límites](https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user/content_publishing_limit/)
- Conserva UTC para ejecutar y `America/Santiago` para mostrar la programación. Registra cada intento por destino y permite cancelar mientras la publicación siga bajo control local. Una operación remota ya ejecutada requiere el flujo permitido por el proveedor. [Meta Business Suite](https://business.facebook.com/)

## Configuración prevista

Estos nombres sirven como referencia para implementar el conector. La etapa local es independiente de credenciales Meta.

| Tipo | Nombres propuestos |
| --- | --- |
| Configuración del servidor | `META_GRAPH_VERSION`, `META_FACEBOOK_APP_ID`, `META_FACEBOOK_REDIRECT_URI`, `META_INSTAGRAM_APP_ID`, `META_INSTAGRAM_REDIRECT_URI` |
| Secretos del servidor | `META_FACEBOOK_APP_SECRET`, `META_INSTAGRAM_APP_SECRET`, `META_TOKEN_ENCRYPTION_KEY`, `META_WEBHOOK_VERIFY_TOKEN` |
| Datos protegidos por cuenta | Tokens de acceso y renovación cuando apliquen, expiración y permisos concedidos |

## Insights, bandeja y anuncios

Implementa los insights por plataforma y periodo con el conjunto de permisos del activo. Registra `N/D` cuando Meta no entregue una métrica y una unidad explícita cuando la entregue. Para habilitar webhooks, verifica autenticidad sobre el cuerpo original, confirma las suscripciones por activo y deduplica antes de incorporar comentarios o prospectos. La mensajería requiere validar la ventana aplicable al origen de cada conversación. [Insights](https://developers.facebook.com/docs/insights/references/) · [Cambios de mensajería](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/changelog/) · [Lead Ads](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-leadgen/)

Para anuncios, confirma cuenta, moneda, zona horaria, permisos y vigencia de la categoría especial `HOUSING` para el mercado y el tipo de aviso. Mantén los borradores en el panel hasta contar con autorización de presupuesto, público y alcance. [Marketing API](https://developers.facebook.com/documentation/ads-commerce/marketing-api) · [Categorías especiales](https://developers.facebook.com/docs/marketing-api/reference/adcampaigngroup/?locale=es_LA)

## Solicitud al administrador de activos

> Para verificar la integración orgánica de Cota Clara, necesitamos confirmar qué Página e Instagram profesional están bajo nuestro Business Portfolio y quién puede autorizar contenido. Solicitamos un administrador responsable, un activo dedicado de pruebas y autorización explícita para una prueba con material sintético. La asignación de roles y el OAuth se harán en Meta. Las credenciales de app se cargarán por el canal de secretos del entorno correspondiente.
