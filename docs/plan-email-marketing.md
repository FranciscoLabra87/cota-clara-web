# Plan de Email Marketing · Cota Clara

Borrador para discusión. 1 de diciembre de 2026.

---

## 1. De qué se trata

Cota Clara tiene hoy un sitio que publica 59 propiedades, recibe solicitudes por formulario, las guarda en base de datos y manda dos correos automáticos por cada una: el aviso al equipo y la confirmación a la persona. Ese correo transaccional funciona y está probado.

Lo que no existe es el otro correo: el que sale cuando **nosotros** decidimos escribir, no cuando el cliente llena un formulario. Eso es lo que este plan arma.

**Objetivo del primer trimestre:** tener una lista propia de al menos 300 contactos que dieron permiso, mandarles un boletín mensual de propiedades, y que de ahí salgan solicitudes medibles en el CRM.

No es "mandar correos". Es construir el único canal de distribución que la firma va a controlar sin pagarle a nadie.

---

## 2. El problema de partida: no hay lista

Esto hay que decirlo claro antes de cualquier cosa.

En la base de datos hay correos en dos lugares:

- `solicitudes` — gente que llenó un formulario en el sitio.
- `crm_interesados` — los mismos, más los que el equipo agregó a mano.

En los dos casos la persona dio su correo **para que le respondieran su consulta**. Eso no es permiso para recibir campañas. Usarlo como lista de marketing es exactamente el camino corto que termina con el dominio en la carpeta de spam.

Y el *dataframe* de clientes que hay para importar está en la misma situación hasta que se sepa de dónde salió cada fila.

**La lista se construye. No se tiene.**

---

## 3. Decisiones previas (Fase 0)

Cinco cosas que hay que resolver antes de escribir una línea de código. Ninguna toma más de una conversación, pero todas condicionan el diseño.

### 3.1 Separar el remitente de marketing del transaccional

**Esta es la decisión más importante del plan.**

Hoy todo sale de `info@cotaclara.cl`, sobre el dominio verificado en Resend. Si por ese mismo remitente sale un envío masivo y un 5% rebota o alguien lo marca como spam, Gmail baja la reputación del dominio completo. El efecto no se queda en la campaña: **las confirmaciones que hoy llegan a Recibidos empiezan a caer en spam**. Se pierde lo que ya funciona por querer ganar lo nuevo.

La solución es estándar en la industria: un subdominio aparte para marketing, verificado en Resend como dominio independiente, con su propio DKIM. Por ejemplo `novedades@mkt.cotaclara.cl`. Si la campaña quema reputación, la quema sola.

Decisión a tomar: el nombre del subdominio y el del remitente.

### 3.2 Plan de Resend

| Plan | Costo | Tope mensual | Tope diario |
|---|---|---|---|
| Free (el actual) | US$ 0 | 3.000 | 100 |
| Pro | US$ 20/mes | 50.000 | sin tope diario relevante |

Con el plan gratis, una campaña a 500 contactos son cinco días de envío y consume un sexto del cupo mensual que hoy comparte con el transaccional. Funciona para empezar y para probar, pero el **tope de 100 al día** obliga a que el envío sea por lotes con reloj, no un botón que manda todo de una vez. Esa arquitectura hay que construirla igual, porque el calentamiento del dominio la exige.

Recomendación: partir en Free durante el calentamiento (las primeras 4 a 6 semanas nunca pasan de 100 diarios de todas formas) y pasar a Pro cuando la lista supere los 400 contactos activos.

### 3.3 Confirmar el origen del dataframe

Por cada bloque de contactos hay que poder decir de dónde salió. Tres categorías prácticas:

- **Clientes y contactos propios** (trabajaron con la firma o con los socios, dieron el correo) → se les puede escribir.
- **Mezcla o no se sabe** → se les manda **un** correo de permiso y solo siguen los que aceptan. Es lo más probable, y es la decisión correcta: sacrifica tamaño de lista y salva el dominio.
- **Comprada o raspada** → no sale por el dominio de Cota Clara. Sin excepción.

### 3.4 Quién aprueba cada envío

Un correo que salió a 500 personas no se puede corregir. Tiene que haber una persona que lo lea completo y lo apruebe, y el panel tiene que exigir esa aprobación antes de encolar el envío. Con dos administradores (Francisco y Gustavo), lo natural es que quien redacta no sea quien aprueba.

### 3.5 Cadencia y quién escribe

Mensual es sostenible. Quincenal suena mejor y se abandona al tercer mes. La causa de muerte de los boletines no es la lista, es que nadie los escribe.

Decisión: mensual, día fijo, y una persona con nombre responsable del contenido.

---

## 4. Audiencias

Cuatro, con contenido distinto. No se les manda lo mismo.

| Audiencia | De dónde sale | Qué recibe | Tamaño estimado |
|---|---|---|---|
| **Suscriptores del sitio** | Formulario nuevo en el sitio, doble opt-in | Boletín de propiedades | 0 al empezar, crece solo |
| **Contactos propios** (dataframe) | Importación + correo de permiso | Boletín de propiedades | por confirmar |
| **Interesados del CRM** | `crm_interesados` | Nada masivo. Seguimiento individual del corredor | los que haya |
| **Inmobiliarias y corredores** | Lista armada a mano | Correo B2B: stock disponible, canjes | 20 a 50 |

La tercera fila es importante: a un interesado que consultó una propiedad hace dos semanas no se le manda un boletín. Se le llama. El correo masivo diluye un lead caliente. Lo que sí corresponde es invitarlo a suscribirse, una vez, dentro de la conversación comercial que ya existe.

---

## 5. Mensajes

**Mensaje central:** Cota Clara sabe lo que vale una propiedad, y lo dice con números.

Eso ya está en el lema de la firma ("El valor de saber") y es la ventaja real frente a la corredora que solo publica avisos. Los correos tienen que sonar a eso: tasación, cifras, criterio. No a "¡no te pierdas esta oportunidad!".

Cuatro mensajes de apoyo, uno por objetivo:

1. **Vitrina** — "Esto es lo que hay disponible este mes, con su precio y su valor por m²." Prueba: las 59 fichas con datos técnicos reales.
2. **Captación** — "Antes de poner su propiedad en venta, sepa cuánto vale." Prueba: el servicio de tasación y la ficha técnico-legal.
3. **Posicionamiento** — "Qué está pasando con los precios en su comuna." Prueba: los datos propios del inventario y de las visitas.
4. **Seguimiento** — "Entró algo parecido a lo que buscaba." Prueba: el inventario filtrado por comuna y operación.

Tono: sobrio. La marca es Azul Petróleo y Montserrat, no un volante de supermercado. Los correos que el sitio ya manda (la confirmación de solicitud) marcan la pauta visual y hay que seguirla.

---

## 6. Los cuatro objetivos, en orden

Están marcados los cuatro. Los cuatro son buenos. Pero son cuatro proyectos, y hacerlos juntos significa hacerlos los cuatro mal. Este es el orden y por qué.

### Primero: la vitrina de propiedades nuevas

Va primero porque el contenido **ya está hecho**. Las propiedades están en la base con foto, precio, comuna y ficha. Y las plantillas de correo ya saben dibujar una propiedad: la confirmación de solicitud muestra hasta tres sugeridas con foto, precio y enlace (`htmlConfirmacion` en `src/lib/leads.ts`). El boletín es esa misma tarjeta, repetida ocho veces, con un encabezado arriba.

Costo de contenido por envío: una hora. Elegir las propiedades y escribir tres líneas de presentación.

Y mide algo que ninguna otra cosa mide: qué propiedades le interesan de verdad a la lista. Cada clic queda registrado.

### Segundo: el seguimiento de leads tibios

Va segundo porque se monta sobre la misma máquina de envío del boletín, y porque la materia prima ya está en el CRM. Un interesado en etapa `contactado` o `visito` que lleva tres semanas sin movimiento recibe un correo con propiedades parecidas a la que consultó. La función que las elige ya existe (`sugeridasParaCorreo`).

No es masivo: es automático y uno a uno. Eso cambia todo. No necesita lista de suscriptores, no necesita calentamiento, y tiene la tasa de respuesta más alta de los cuatro.

### Tercero: la captación de propiedades

Va tercero porque necesita una audiencia que hoy no existe en ninguna parte: **dueños de propiedades que todavía no son clientes**. No están en la base de datos. Conseguirlos es un proyecto propio (contenido en el sitio, posicionamiento, el gancho de la tasación), y el correo es el último paso, no el primero.

Lo que sí se puede hacer ya: a los que se suscriban al boletín, preguntarles en el formulario si además tienen una propiedad que podrían vender. Una casilla. Eso construye la audiencia mientras crece la lista.

### Cuarto: el contenido de posicionamiento

Va último, y con una condición: **no se empieza hasta que haya quien lo escriba cada mes**. Un informe de mercado por comuna es el correo de mayor valor de los cuatro y el único que posiciona a la firma como la que sabe. También es el que más trabajo cuesta y el primero que se abandona.

La alternativa barata, mientras no haya quien escriba: un párrafo de análisis arriba del boletín. Dos o tres frases con lo que se vio ese mes. Esa es la versión que sobrevive.

---

## 7. Calendario, 12 semanas

| Semana | Qué pasa | Entregable |
|---|---|---|
| 1 | Decisiones de Fase 0. Subdominio de marketing verificado en Resend. Revisar el dataframe: columnas, filas, correos válidos, duplicados | Subdominio andando, informe del dataframe |
| 2 | Tabla de suscriptores en la base. Página de baja de un clic. Formulario de suscripción en el sitio (pie, fichas) | Se puede suscribir y dar de baja |
| 3 | Doble opt-in: correo de confirmación de suscripción. Importador del dataframe al panel, en estado pendiente | Lista importada, nadie activo todavía |
| 4 | Correo de permiso al dataframe, 50 al día. Plantilla del boletín | Lista real conocida |
| 5 | Panel de campañas: redactar, vista previa, prueba, aprobar. Envío por lotes con reloj | Se puede mandar una campaña |
| 6 | Webhook de rebotes y quejas de Resend. Baja automática | La lista se limpia sola |
| 7 | **Boletín n.º 1.** Calentamiento: 20 al día, los contactos más cercanos primero | Primer envío real |
| 8 | Medir. Ajustar asunto y plantilla según lo que pasó | Números del n.º 1 |
| 9 | Secuencia de seguimiento a leads tibios del CRM | Automatización andando |
| 10 | **Boletín n.º 2.** 50 al día | Segundo envío |
| 11 | Casilla de "tengo una propiedad que vender" en el formulario de suscripción | Audiencia de captación empieza |
| 12 | **Boletín n.º 3.** 100 al día. Revisión del trimestre | Tres envíos y métricas comparables |

Las semanas 2 a 6 son construcción. Se pueden acortar bastante si se acepta la primera campaña con menos panel y más SQL, pero el envío por lotes, la baja de un clic y el webhook de rebotes no son opcionales en ninguna versión.

---

## 8. Qué hay que construir

Siguiendo el patrón del módulo de redes sociales (`src/lib/redes.ts` + `src/app/panel/redes`), que es el precedente más cercano en el repo.

### Base de datos

- **`suscriptores`** — correo, nombre, origen (sitio / importado / b2b), estado (pendiente / activo / baja / rebotado), token de baja, fecha y texto del consentimiento, intereses opcionales (comunas, tipo, operación).
- **`campanas`** — asunto, cuerpo, segmento, estado (borrador / aprobada / enviando / enviada), quién la aprobó.
- **`campana_envios`** — una fila por destinatario: estado, id de Resend, si abrió, si hizo clic, si rebotó. Esta tabla es la que permite el envío por lotes y la que da las métricas.

Cada cambio va como migración en `db/migrations/`, aplicada a la base real **antes** de pushear el código, como siempre en este repo.

### Envío por lotes

Un disparador de reloj (*cron trigger*) del Worker, cada diez minutos, que toma los envíos pendientes que caben bajo el tope diario, los manda y los marca. Hoy `wrangler.jsonc` no tiene ninguno configurado: hay que agregarlo.

La idempotencia se resuelve como en redes sociales: la fila se escribe en estado "enviando" **antes** de llamar a Resend. Si el Worker muere en medio, el reintento ve el rastro y no manda dos veces el mismo correo a la misma persona.

### Baja y rebotes

- Página `/baja/<token>` que da de baja con un clic, sin login y sin preguntar por qué. Obligatoria por ley y por Gmail.
- Cabeceras `List-Unsubscribe` y `List-Unsubscribe-Post` en cada envío. Desde 2024 Gmail y Yahoo las exigen a los remitentes con volumen, y sin ellas el correo va a spam directo.
- Webhook de Resend que recibe rebotes y quejas y da de baja automáticamente. Un correo que rebota duro no se vuelve a usar nunca.

### Panel

`/panel/campanas`: redactar, vista previa con las propiedades reales, mandarse una prueba a sí mismo, aprobar, y ver el avance del envío con sus métricas. Igual que `/panel/redes`.

---

## 9. Piezas de contenido

| Pieza | Qué dice | Prioridad |
|---|---|---|
| Correo de confirmación de suscripción | "Confirma tu correo." Un botón, nada más | Imprescindible |
| Correo de permiso al dataframe | "Fuiste contacto nuestro. ¿Quiere recibir el boletín?" Honesto sobre de dónde salió su correo | Imprescindible |
| Plantilla del boletín | Encabezado de marca, párrafo de análisis, 6 a 8 propiedades con foto y precio, pie con contacto y baja | Imprescindible |
| Página de baja | Confirmación sobria. Sin regateo | Imprescindible |
| Formulario de suscripción | Pie del sitio, fichas, listado. Correo y nada más, o correo + comuna de interés | Imprescindible |
| Boletines 1, 2 y 3 | El contenido real de cada envío | Imprescindible |
| Correo de seguimiento al CRM | "Entró algo parecido a lo que vio" | Deseable |
| Correo B2B a inmobiliarias | Stock y canjes | Deseable |

---

## 10. Métricas

**La que importa:** solicitudes y llamadas que vienen del correo. Todo lo demás es intermedio.

Se mide con una etiqueta en los enlaces del boletín y mirando el CRM: un interesado nuevo cuyo primer contacto cae el día del envío es del correo.

Indicadores intermedios, con referencias del rubro inmobiliario. Son referenciales; lo que vale es la propia serie mes a mes.

| Indicador | Referencia | Alarma |
|---|---|---|
| Entrega | sobre 98% | bajo 95%, revisar la lista |
| Apertura | 20% a 30% | bajo 15%, revisar el asunto |
| Clics | 2% a 4% | bajo 1%, revisar las propiedades elegidas |
| Bajas | bajo 0,5% por envío | sobre 1%, la lista no quería esto |
| Quejas de spam | bajo 0,1% | sobre 0,3%, parar el envío |

Las aperturas hay que leerlas con cuidado: la protección de privacidad de Apple Mail abre los correos sola y las infla. El clic es el dato honesto.

Revisión después de cada envío, y comparación de los tres al cierre del trimestre.

---

## 11. Costos

| Concepto | Costo |
|---|---|
| Resend Free (hasta 3.000/mes) | US$ 0 |
| Resend Pro (hasta 50.000/mes) | US$ 20/mes |
| Subdominio de marketing | US$ 0, el DNS ya se controla en Cloudflare |
| Infraestructura de envío | US$ 0, corre en el Worker que ya existe |

Todo el gasto de dinero del plan son esos US$ 20 mensuales, y recién cuando la lista los justifique. El gasto real es de tiempo: construir el módulo, y después una hora al mes para siempre.

---

## 12. Riesgos

**Reputación del dominio.** El riesgo mayor. Se controla con el subdominio aparte, el calentamiento gradual, el webhook de rebotes y no mandarle nunca a quien no dijo que sí.

**Que la lista quede chica.** Muy posible: si el dataframe resulta ser mezcla, el correo de permiso puede dejar 80 contactos de 500. Es el resultado correcto. Ochenta personas que quieren recibirlo valen más que quinientas que no. Y el formulario del sitio hace crecer la lista sola desde el día que se publica.

**Que se abandone al tercer mes.** El riesgo más probable de todos. Se controla con la decisión 3.5: día fijo, una persona responsable, y un formato que se arma en una hora. El boletín que se puede hacer en una hora es el que se sigue haciendo.

---

## 13. Lo legal

- **Ley 19.496, art. 28 B.** Toda comunicación promocional por correo debe identificar al remitente, decir en el asunto de qué se trata, y ofrecer una vía gratuita y expedita para pedir que no se envíe más. La página de baja de un clic cumple esto.
- **Ley 19.628** sobre datos personales: el dato se usa para el fin por el que se entregó.
- Guardar, por cada suscriptor, **cuándo** y **con qué texto** dio su permiso. Esa columna es la defensa si alguien reclama, y es gratis mientras se guarde desde el principio.

---

## 14. Próximos pasos

1. Resolver las cinco decisiones de la sección 3. Son una conversación.
2. Pasar el dataframe para revisarlo: cuántas filas, qué columnas, cuántos correos válidos, cuántos duplicados, y de dónde salió cada bloque.
3. Con eso decidido, escribir el spec técnico de la Fase 1 (la lista) y recién ahí tocar código.

Lo que **no** hay que hacer todavía: mandar nada. Ni una prueba a la lista importada.
