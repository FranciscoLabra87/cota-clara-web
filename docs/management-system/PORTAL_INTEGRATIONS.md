# Integraciones con portales inmobiliarios

Fuentes oficiales revisadas el 28 de noviembre de 2026. La matriz describe capacidades documentadas por cada proveedor. El estado de las cuentas de Cota Clara requiere validación con los respectivos administradores.

| Prioridad | Canal | Vía documentada | Estado para Cota Clara |
| --- | --- | --- | --- |
| P0 | Cota Clara | Inventario, medios y fichas del sitio | Inventario maestro existente |
| P1 | Publica Propiedades | API JSON con sandbox y alternativa de feed XML | Pendiente de alta y credencial de prueba. [Contrato](https://publicapropiedades.cl/software-de-corretaje/api) |
| P1 | ChilePropiedades | Feed consumido por el portal y API de feedback | Pendiente de homologar el feed y emitir token. [Feed](https://chilepropiedades.cl/integraciones/crear-feed) · [Feedback](https://chilepropiedades.cl/integraciones/api-documentacion) |
| P1 | Mercado Libre y Portal Inmobiliario | API oficial MLC, OAuth y paquete con cupos. Un aviso puede aparecer en ambos sitios | Pendiente de autorización de la cuenta, app y paquete. [Publicación](https://developers.mercadolibre.cl/es_cl/publica-inmueble) · [Paquetes](https://developers.mercadolibre.cl/gestionar-paquetes-de-inmuebles) |
| P2 | TOCTOC | Plan comercial con sincronización de cartera | Pendiente de especificación y convenio para CRM propio. [Planes](https://www.toctoc.com/empresas/corredoras/planes) |
| P2 | Yapo.cl | Oferta comercial con integración de CRM e inventarios | Pendiente de confirmar protocolo, condiciones y distribución externa. [Corredores](https://mkt.yapo.cl/brokers-yapo-cl/) |
| P2 | Proppit | Feed XML para Chile e integración CRM | Soporte debe habilitar la cuenta y homologar el feed. [CRM](https://info.proppit.com/es/support/puedo-usar-un-crm-para-subir-mis-propiedades-en-proppit) · [XML por país](https://info.proppit.com/es/support/formatos-para-el-xml) |
| P3 | GoPlaceIt | Publicación y gestión con plan | Pendiente de confirmar si admite un CRM propio. [Publicación](https://www.goplaceit.com/cl/publicar) |
| P3 | Emol Propiedades | Publicación por oferente registrado | Pendiente de confirmar vía automatizada autorizada. [Términos](https://www.propiedades.emol.com/index/terminos) |
| P3 | Doomos Chile | Operación actual por verificar | Pendiente de confirmar operación chilena con el proveedor |
| P3 | Mitula, Trovit, Nestoria, Nuroa y otros | Modelo de agregación o feed según proveedor | Pendiente de confirmar cobertura chilena y canales indirectos antes de distribuir. [Mitula](https://homes.mitula.com/) |
| P3 | Facebook Marketplace | Gestión manual cuando la opción esté disponible para la cuenta | Pendiente de confirmar elegibilidad. [Meta para bienes raíces](https://es-la.facebook.com/business/industries/real-estate) |

## Entornos y evidencia

| Estado | Evidencia |
| --- | --- |
| Simulación local | Datos de prueba o resultado local con etiqueta de simulación |
| Sandbox | Credencial separada y verificación de un resultado en el entorno oficial de prueba |
| Sin conexión | Falta autorización, homologación, contrato, credencial o verificación para la cuenta |
| Manual asistido | Estado y URL ingresados por el operador en el panel |
| Producción verificada | Cuenta autorizada, prueba de alcance aprobado y estado observado en la salida del proveedor |

Una revisión de ficha o una simulación local solo acredita preparación. Para los feeds, registra la versión enviada y espera el resultado del portal antes de indicar que existe una publicación. La revisión de una conexión se hace por cuenta y canal.

## Publica Propiedades

El contrato publicado identifica la versión `2026-09-17`. La API recibe JSON desde `https://connectorproperty.com/api/v1` con autorización Bearer. El proveedor documenta llaves separadas para test y producción. En test entrega una vista previa privada. [API para integradores](https://publicapropiedades.cl/software-de-corretaje/api)

- Usa códigos externos Cota Clara estables para la corredora, sus agentes y cada propiedad. Da de alta primero la corredora y luego el agente. `PUT /listings/{external_id}` crea o actualiza la ficha y puede reactivarla. `GET /listings/{external_id}` devuelve el estado y `DELETE /listings/{external_id}` retira el aviso conservando su historial. Modela la intención de ciclo de vida para impedir que un trabajo obsoleto reactive un aviso. [Contrato y bajas](https://publicapropiedades.cl/software-de-corretaje/api)
- Valida datos de corredora, agente y código comercial, operación, tipo, precio positivo en UF o CLP, región y comuna. El título admite de 10 a 120 caracteres y la descripción plana, de 30 a 8.000 sin teléfonos ni correos. Se requieren de una a 25 fotos HTTPS en JPEG, PNG o WebP. El arriendo de departamento u oficina requiere informar gastos comunes en CLP. El tipo terreno o parcela requiere superficie de terreno. Distingue dato desconocido de cero y usa únicamente datos comerciales autorizados. [Campos y calidad](https://publicapropiedades.cl/software-de-corretaje/api)
- Antes de implementar consultas entrantes, solicita la clave de firma y la habilitación del webhook en soporte. Verifica firma y antigüedad sobre el cuerpo recibido, deduplica el identificador de entrega y prueba `429` con `Retry-After`. El proveedor también documenta una consulta de respaldo. [Webhooks y límites](https://publicapropiedades.cl/software-de-corretaje/api)

El repositorio incluye validación local de la ficha y una muestra del `PUT` con imágenes en un dominio reservado para pruebas. La suite verifica el mapeo de campos, los límites y el identificador estable. La homologación requiere dar de alta y comprobar una ficha sintética en el sandbox del proveedor.

### Activación

- [ ] Solicitar alta de integrador, identificar corredora y agente de prueba y pedir `CP_API_KEY` de sandbox por un canal seguro.
- [ ] Validar en sandbox altas y cambios repetidos, consulta, baja, reactivación y estados de error con un `external_id` sintético. Solicitar `CP_WEBHOOK_SECRET` solo cuando se habilite esa etapa.
- [ ] Confirmar plan aplicable, identidad comercial y correspondencia de avisos existentes. Solicitar una llave distinta de producción, guardar los secretos en el servidor y obtener aprobación para un piloto con una sola ficha.

## ChilePropiedades

El portal importa un feed cuyo acceso entrega la corredora. La estructura XML publicada usa `listings/listing` con `referenceId`, `propertyType`, `commune` y un `prices/price` numérico con atributos `currency` y `operation`. El importador toma un solo precio efectivo. Mapea UF a `CLF`, CLP a `CLP` y conserva el valor. El ejemplo documenta operaciones `Venta`, `Arriendo` y `Arriendo Diario`, y pide un nombre nuevo al reemplazar imágenes. [Formato del feed](https://chilepropiedades.cl/integraciones/crear-feed)

La frecuencia habitual indicada es diaria. El resultado de una publicación puede consultarse con `GET /api-integraciones/estado-publicacion`, un token en `Authorization` y el código externo opcional `publicationId`. El feedback puede traer resultados sin ID ni URL. La ausencia deliberada de una ficha del feed puede causar su retiro en la siguiente sincronización normal. Publica únicamente instantáneas validadas y conserva la última válida ante errores, conteos inesperados o inventario incompleto. [Frecuencia](https://chilepropiedades.cl/integraciones) · [Feedback](https://chilepropiedades.cl/integraciones/api-documentacion) · [Bajas](https://chilepropiedades.cl/preguntas-frecuentes)

### Activación

- [ ] Solicitar homologación a `integraciones@chilepropiedades.cl`, confirmar plan, límite de avisos, mecanismo de acceso, frecuencia y validación con una cartera sintética.
- [ ] Confirmar opciones de respuesta ante feed vacío, foto reemplazada y retiro. Entregar una URL de staging solo cuando el proveedor confirme el procedimiento de prueba.
- [ ] Emitir `CHILEPROPIEDADES_FEEDBACK_TOKEN` en la cuenta autorizada y validar estado y retirada de una ficha de prueba antes del piloto.

## Mercado Libre y Portal Inmobiliario

La publicación inmobiliaria MLC se crea con `POST /items`. Mercado Libre documenta `CMG_SITE` con valor `POI` para que un mismo aviso aparezca también en Portal Inmobiliario. Desde el 1 de octubre de 2026 exige el contacto del vendedor con `seller_contact.country_code2` y `seller_contact.phone2`. Usa exclusivamente el WhatsApp comercial aprobado. Selecciona categoría por operación y tipo de inmueble y consulta sus atributos vigentes antes de emitir el cuerpo. [Publicación MLC](https://developers.mercadolibre.cl/es_cl/publica-inmueble) · [Categorías](https://developers.mercadolibre.cl/es_cl/categorias-atributos-inmuebles)

El alta consume cupo de un paquete. El paquete Silver requiere al menos una foto. La autenticación requiere una app, autorización de la cuenta, URI exacta y almacenamiento seguro de tokens. Si se habilita PKCE en la app, úsalo en el flujo. Persiste cada refresh token renovado de forma coordinada porque solo es válido el último y se usa una vez. Si un alta expira sin respuesta, reconcilia el aviso existente o solicita revisión antes de otro `POST`. [Paquetes](https://developers.mercadolibre.cl/gestionar-paquetes-de-inmuebles) · [Autenticación](https://developers.mercadolibre.cl/autenticacion-y-autorizacion)

### Activación

- [ ] Registrar la app en la cuenta corporativa, confirmar callback y permisos para lectura, escritura y renovación de sesión. `MERCADOLIBRE_APP_ID` y `MERCADOLIBRE_APP_SECRET` son nombres propuestos para configuración futura.
- [ ] Confirmar paquete, cupos y condiciones de usuario de prueba con el ejecutivo. Acordar qué acciones pueden ejecutarse sin afectar publicaciones ni facturación.
- [ ] Homologar categoría, contacto, precio, ubicación, fotos y calidad para una ficha de prueba autorizada. Verificar la correspondencia entre ambos portales antes de ampliar la distribución.

## Solicitud a proveedores

> Somos Cota Clara, corredora en Chile, y queremos integrar nuestro inventario mediante un canal autorizado. ¿Podrían compartir la especificación vigente, el mecanismo de alta y autenticación, el entorno de pruebas y un ejemplo de datos sintéticos? Nos interesa confirmar altas, cambios de precio, baja y reactivación, frecuencia y límites, identificación de avisos existentes, errores, leads y condiciones de plan. Por favor indiquen el procedimiento para homologar una sola ficha de prueba y un canal seguro para entregar credenciales.

Para TOCTOC, Yapo y Proppit, añade las preguntas por campos requeridos en Chile, feed de reemplazo completo o incremental y portales de distribución incluidos. Para GoPlaceIt, Emol, Doomos y agregadores, pregunta primero si aceptan integradores directos y qué relación comercial lo habilita. Para Marketplace, solicita documentación oficial del programa, cobertura, tipo de cuenta y formatos autorizados antes de considerar una automatización.
