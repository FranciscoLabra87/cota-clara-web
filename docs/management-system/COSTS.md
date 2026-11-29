# Costos de operación

Estimación mensual al 28 de noviembre de 2026. Usa un dólar observado de CLP 1.037,91 por USD del 27 de noviembre y una UF de CLP 41.426,11 del 28 de noviembre. Los equivalentes están redondeados y dependen del tipo de cambio de facturación, del consumo total de la cuenta y de los impuestos aplicables. [Banco Central de Chile](https://si3.bcentral.cl/siete/ES/Siete/Cuadro/CAP_TIPO_CAMBIO/MN_TIPO_CAMBIO4/DOLAR_OBS_ADO?idSerie=F073.TCO.PRE.Z.D) · [UF del SII](https://www.sii.cl/valores_y_fechas/uf/uf2026.htm)

## Infraestructura

| Componente | Base y variables de costo |
| --- | --- |
| Workers | El plan Free tiene límites diarios. Workers Paid parte en USD 5 al mes, cerca de CLP 5.190, con 10 millones de solicitudes y 30 millones de milisegundos de CPU mensuales incluidos. Sobre esos tramos, USD 0,30 por millón de solicitudes y USD 0,02 por millón de milisegundos de CPU. [Tarifa](https://developers.cloudflare.com/workers/platform/pricing/) |
| D1 | En Free, 5 millones de filas leídas y 100.000 escritas por día, con 5 GB totales. En Paid, incluye 25.000 millones de lecturas y 50 millones de escrituras al mes, además de los primeros 5 GB. Considera las filas agregadas por índices. [Tarifa](https://developers.cloudflare.com/d1/platform/pricing/) |
| R2 Standard | Incluye 10 GB-mes, un millón de operaciones clase A y 10 millones clase B al mes. El excedente de almacenamiento cuesta USD 0,015 por GB-mes. [Tarifa](https://developers.cloudflare.com/r2/pricing/) |
| Images | Considera las transformaciones únicas que se sumen al consumo del sitio. En Images Paid se incluyen 5.000 mensuales, con USD 0,50 por cada mil adicionales. [Tarifa](https://developers.cloudflare.com/images/pricing/) |
| Queues para el futuro | Workers Paid incluye un millón de operaciones mensuales y cobra USD 0,40 por millón adicional. La entrega común usa tres operaciones por mensaje y los reintentos suman lecturas. [Tarifa](https://developers.cloudflare.com/queues/platform/pricing/) |

El panel local reutiliza Workers, D1 y las fotos existentes. Su costo incremental de infraestructura puede ser USD 0 (CLP 0) si queda dentro de las cuotas disponibles de la cuenta. Para un escenario pequeño en Workers Paid, presupuesta USD 5 (CLP 5.190) mensuales antes de extras. El escenario supone 100.000 solicitudes dinámicas con 10 ms de CPU en promedio, un millón de filas D1 leídas y 20.000 escritas, hasta 10 GB-mes de R2 Standard dentro de las cuotas de operaciones y hasta 5.000 transformaciones únicas. Si toda la cuenta ocupa 20 GB-mes de R2 Standard con las operaciones aún cubiertas, añade USD 0,15 (CLP 156). Los planes contratados y el consumo real deben revisarse en la cuenta antes de presupuestar producción.

## Servicios y contratos

| Proveedor | Referencia mensual |
| --- | --- |
| Publica Propiedades | La oferta del proveedor describe integración y publicaciones sin costo. Confirma las condiciones de alta y el plan que aplica a la cuenta de Cota Clara. [Oferta para integradores](https://publicapropiedades.cl/software-de-corretaje) · [Contrato API](https://publicapropiedades.cl/software-de-corretaje/api) |
| ChilePropiedades | El proveedor ofrece sincronización sin costo cuando la integración es factible, sujeta al cupo del plan. Las referencias públicas son CLP 3.990 a CLP 15.990 al mes, aproximadamente USD 3,84 a USD 15,41, para planes de 30 a 10.000 avisos. Confirma el plan en la cuenta. [Integración](https://chilepropiedades.cl/integraciones) · [Precios](https://chilepropiedades.cl/preguntas-frecuentes) |
| Mercado Libre y Portal Inmobiliario | Se requiere paquete. El precio depende de la oferta aplicable a la cuenta. [Paquetes](https://developers.mercadolibre.cl/gestionar-paquetes-de-inmuebles) |
| TOCTOC | El plan Inicia publica hasta 25 propiedades por UF 1,25 + IVA al mes, equivalente a CLP 51.783 o USD 49,89 antes de IVA. Los demás planes tienen otros cupos y valores. [Planes](https://www.toctoc.com/empresas/corredoras/planes) |
| Yapo, Proppit y otros portales | Pendiente de oferta para la cuenta, volumen, homologación y alcance de distribución. [Yapo](https://mkt.yapo.cl/brokers-yapo-cl/) · [Proppit](https://info.proppit.com/es/support/puedo-usar-un-crm-para-subir-mis-propiedades-en-proppit) |
| Meta Ads | El trabajo orgánico local tiene gasto publicitario de CLP 0 (USD 0). Cualquier campaña activa requiere presupuesto y autorización propios. [Marketing API](https://developers.facebook.com/documentation/ads-commerce/marketing-api) |

## Mantenimiento

Reserva de planificación ilustrativa de 4 a 8 horas mensuales tras la activación, para revisar entregas, permisos, cambios de contrato e incidencias. A una tarifa supuesta de CLP 30.000 por hora, representa CLP 120.000 a CLP 240.000 (USD 116 a USD 231) al mes. Es un cálculo interno de horas por tarifa. Cotiza por separado la homologación inicial, la revisión de Meta y la atención de incidentes fuera del alcance operativo.

Para validar el presupuesto, registra durante un mes solicitudes, CPU, filas D1, espacio y operaciones R2, transformaciones, frecuencia de exportaciones y cupos contratados. El costo depende del total compartido con el portal público y de la frecuencia de lectura de los conectores.
