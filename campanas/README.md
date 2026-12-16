# Campañas de inversión · Cota Clara

Sistema de campañas para Meta Ads de los tres proyectos foco de **Proyectos de
Inversión**. Objetivo: captar leads de inversionistas, no vender el
departamento en el aviso.

- Eslogan de campaña: **Tu próxima inversión comienza con una buena decisión.**
- Eslogan institucional: **El valor de saber.**
- CTA principal: **Más información.**

Estado al 8 de diciembre de 2026: **información cargada, producción no
iniciada.** Faltan datos oficiales y la autorización de las inmobiliarias.

## Cómo está organizado

```
campanas/
  README.md                       este documento
  audio/                          pistas musicales (fuera de git)
  proyectos/<slug>/
    fuente/                       material extraído de los brochures (fuera de git)
      brochure-texto.txt          todo el texto del brochure
      <categoria>-<detalle>--<ancho>x<alto>.jpg
  salida/                         piezas renderizadas (fuera de git)
```

El material de origen y las piezas **no se commitean**: son renders y
fotografías de terceros (Habite, Santolaya y la inmobiliaria de Parque
Mackenna) y todavía no hay autorización escrita para publicarlos. Lo que sí va
a git es el texto de la campaña, los datos y el código que arma las piezas.

Categorías de archivo: `fachada-`, `comun-` (espacios comunes), `interior-`,
`entorno-`, `planta-`, `estilo-vida-`.

## Los tres proyectos

### Condiciones comerciales

Vienen del equipo de Cota Clara, **no del brochure**. Hay que confirmarlas por
escrito antes de publicar.

| | Parque Mackenna | Martín de Solier | Seminario 775 |
| --- | --- | --- | --- |
| Comuna | Macul | Cerrillos | Ñuñoa |
| Precio desde | 3.200 UF | 2.073 UF | 3.400 UF |
| Entrega | Inmediata | Inmediata | 2027 |
| Bono pie | 10 % | 10 % | 10 % |
| Arriendo garantizado | — | 2 años | — |
| Enfoque | Inversión inmediata | Accesibilidad | Inversión a futuro |
| Gancho | ¿Por qué esperar para comenzar a invertir? | Tu próxima inversión inmobiliaria desde 2.073 UF | Las buenas inversiones comienzan con planificación |

El arriendo garantizado y el bono pie siempre se escriben **sujetos
a condiciones comerciales**. Nunca se promete rentabilidad, plusvalía ni
aprobación de crédito.

---

### 01 · Parque Mackenna — Macul

**Verificado en el brochure:**

- Vicuña Mackenna 4192, Macul. Sitio del proyecto: `parquemackenna.cl`.
- A pasos del metro **Camino Agrícola**; sector residencial, cercano a
  universidades, institutos, cafeterías y restaurantes.
- Tipologías (torres III y IV):
  - **Tipo A · 2D+2B** — 45 m² útiles + 10 m² terraza = **55 m² totales**
  - **Tipo B · 1D+1B** — 30 m² útiles + 9 m² terraza = **39 m² totales**
  - **Tipo C · estudio** — 25 m² útiles + 8 m² terraza = **33 m² totales**
- Equipamiento: 2 salas de cine, 2 salones gourmet, 4 piscinas, 2 quinchos
  exteriores, sala de estar con TV y mesas de pool, 1 sala cowork por edificio,
  gimnasio con máquinas Life Fitness, lavandería Spin Ok, wifi en espacios
  comunes, cancha de baby fútbol, bicicleteros, salón de juegos, sala de
  juegos para niños, estacionamientos cubiertos, estación de carga para autos
  eléctricos, seguridad 24 horas, strip center.
- Terminaciones: departamentos full eléctricos, sistema envolvente térmico,
  ventanas PVC termopanel, cristales Low-E en poniente, piso gres porcelánico
  esmaltado, cocina americana con cubierta de cuarzo, campana retráctil Teka,
  encimera vitrocerámica, horno eléctrico, ducha con mampara de cristal,
  barandas de cristal templado, termo eléctrico.

**Material disponible:** 21 imágenes — espacios comunes (muro verde, salón,
terrazas, cine, gimnasio), interiores de departamento, terraza, cocina, las
tres plantas, entorno (metro, cafetería) y una foto de estilo de vida.

**Va sin fachada.** El brochure no trae ninguna vista exterior del edificio y
se decidió no esperarla. La pieza 01 se arma con interior: `comun-lounge-muro-verde`
en cuadrado, `comun-salon-terraza` o `comun-terraza-pool` en vertical y Reels.
El muro verde se repite en las tres piezas, para que el proyecto se reconozca
por ese espacio y no por la fachada.

**Falta:** nombre de la inmobiliaria, número de torres y de unidades, fecha de
recepción municipal, gastos comunes estimados y renta de arriendo de referencia
en el sector.

---

### 02 · Martín de Solier — Cerrillos

**Verificado en el brochure:**

- Inmobiliaria **Habite**. Martín de Solier 4540, Cerrillos.
- **A 5 minutos a pie del metro Cerrillos, Línea 6.** Acceso a Autopista
  Central, Autopista del Sol y Autopista General Velásquez. Cercano a
  Parque Bicentenario de Cerrillos, Parque Pedro Aguirre Cerda, Mall Plaza
  Oeste, Museo Aeronáutico, bancos, paraderos y ciclovías.
- Tipologías: **1 y 2 dormitorios.**
  - 1D+1B: de **31,30 m²** a **40,92 m²** totales (22 plantas distintas,
    B1 a B22).
  - 2D+1B: de **44,34 m²** a **46,64 m²** totales (C1 a C5).
- Equipamiento: hall de acceso, salón gourmet, salón común abierto,
  bicicleteros, gimnasio, pista de trote interior, zona de boxing, lavandería,
  patio exterior con juegos, piscina, quinchos, estacionamientos subterráneos.
- Terminaciones: edificio full electric, baño en suite, piso flotante
  fotolaminado en dormitorios y living, gres porcelanato en cocina y baños,
  cerámica en terraza, espacio para lavadora con descarga, termo eléctrico
  individual, cocina amoblada con horno, encimera y campana eléctrica,
  vanitorio en baños, grifería monomando.

**Material disponible:** 24 imágenes, el set más completo — **fachada real de
la torre** (2000 × 2000), piscina, quincho, patio de juegos, gimnasio, zona de
boxing, bicicletero, interiores de 1D y 2D, planta de amenities y nueve fotos
del entorno (metro, mall, parques, museo, ciclovía).

**Ojo:** el brochure lleva el teléfono y el correo de Habite
(`msolier@habite.cl`). En las piezas de Cota Clara **no va ningún contacto de
la inmobiliaria**: el lead es nuestro.

**Falta:** el detalle del arriendo garantizado (monto, quién lo paga, qué pasa
al año tres), número de unidades disponibles y gastos comunes.

---

### 03 · Seminario 775 — Ñuñoa

**Verificado en el brochure:**

- Inmobiliaria **Santolaya** (`santolaya.cl`).
- Ñuñoa, con acceso a Vicuña Mackenna, Irarrázaval y Bilbao; estación de metro
  Irarrázaval. Cerca de Barrio Italia, Parque Bustamante, supermercados,
  clínicas, colegios y universidades.
- **Edificio mixto:** los dos primeros pisos son oficinas con acceso
  independiente por avenida Irarrázaval.
- Tipologías:
  - **Studio 412** — 31,62 + 4,72 = **36,34 m²**
  - **411 · 1D+1B** — 34,11 + 6,52 = **40,63 m²**
  - **405 · 2D+2B** — 45,87 + 5,36 = **51,23 m²**
  - **408 · 2D+2B** — 44,92 + 8,57 = **53,49 m²**
  - **409 · 2D+2B** — 48,23 + 9,59 = **57,82 m²**
  - **401 · 2D+2B** — 50,84 + 9,85 = **60,69 m²**
  - **413 · 2D+2B** — 51,87 + 10,72 = **62,59 m²**
- Equipamiento: sky bar, zonas de estar en cubierta, quinchos, piscina y zona
  de jardín, gimnasio, lavandería equipada, sala multiuso, sala de coworking,
  bicicletero cerrado, pet spa, casilleros e-lockers, estacionamiento con carga
  eléctrica.
- Terminaciones: cocina full eléctrica con horno, microondas y campana; baño
  en suite con shower door; baños secundarios con tina; piso fotolaminado;
  cerámico en baños y terrazas; papel mural; ventanas de aluminio con
  termopanel; baranda metálica en terraza; citofonía IP.

**Material disponible:** 12 imágenes — **render de la torre** (986 × 988),
piscina del sky bar de noche, lobby, hall, sala multiuso, cocina-comedor,
dormitorios, living y terraza. Es el set más chico y de menor resolución: la
torre a 986 px no da para un fondo a sangre de 1080 × 1350, se usa enmarcada.

**Falta:** mes exacto de entrega en 2027, número de unidades, y una imagen de
fachada en alta resolución.

---

## Sistema de piezas

Seis piezas por proyecto, el mismo orden narrativo en los tres:

| Pieza | Contenido | Qué tiene que lograr |
| --- | --- | --- |
| 01 Impacto | Fachada + precio desde | Que se entienda el proyecto en un segundo |
| 02 Beneficios | Bono pie, entrega, arriendo garantizado | Dar la razón concreta para consultar |
| 03 Arquitectura | Interiores y espacios comunes | Mostrar el estándar del producto |
| 04 Ubicación | Entorno, conectividad y servicios | Sostener el argumento de demanda de arriendo |
| 05 Inversión | Argumento patrimonial | Hablarle al inversionista, no al que va a vivir ahí |
| 06 Conversión | Invitación a pedir información | Cerrar con el formulario |

Tres formatos por pieza, cada uno compuesto aparte, no recortado:
**1080 × 1080**, **1080 × 1350** y **1080 × 1920**.

Total inicial: **18 piezas × 3 formatos = 54 archivos**, más 3 videos
verticales Full HD de 25 a 28 segundos y sus portadas.

### Zonas seguras de Meta

- Reels e historias (1080 × 1920): nada importante en los primeros **250 px**
  de arriba, en los últimos **640 px** de abajo ni en los **150 px** de la
  derecha. Los 640 y los 150 están medidos sobre una captura real de un anuncio
  en Instagram, no estimados: la tarjeta del formulario empieza en y = 1304 y
  la columna de botones en x = 959. Con los 340 que se usaron al principio, el
  bono pie quedaba tapado por el botón «Enviar solicitud».
- Feed (1080 × 1350): el perfil y el nombre tapan la franja superior en el
  preview; dejar aire arriba.
- Todo texto tiene que leerse en un teléfono a tamaño real: mínimo 34 px de
  alto de mayúscula en el lienzo de 1080.

## Video

Estructura de 25 a 28 segundos, la misma para los tres:

| Tramo | Contenido |
| --- | --- |
| 00–03 s | Gancho + primera imagen del edificio |
| 03–07 s | Nombre, comuna, fachada |
| 07–13 s | Precio, bono pie, entrega, beneficios, uno a uno |
| 13–20 s | Interiores, arquitectura, espacios comunes, entorno |
| 20–25 s | Llamado a la acción |
| 25–28 s | Cierre: Cota Clara · El valor de saber · www.cotaclara.cl |

Tiene que entenderse **sin sonido**: todo lo hablado va también en pantalla.

Música: `campanas/audio/nunoa-new-chapter.mp3` (2:07), pensada para Seminario
775. Faltan las pistas de los otros dos, o se usa la misma recortada.

## Cómo se arman las piezas

El motor vive en `campanas/motor/` y lee `campanas/datos/proyectos.ts`, que es
la única fuente. Las tipografías salen de las mismas `.woff2` del sitio
(`herramientas/fuentes.py` las pasa a TTF y `herramientas/metricas.py` exporta
los anchos de glifo, porque el rasterizador dibuja pero no mide).

```powershell
node motor/generar.mjs martin-de-solier --escritorio
node motor/video.mjs martin-de-solier --formato vertical --desde 0 --hasta 139
```

`generar.mjs` deja las 18 piezas; `video.mjs` deja los cuadros del video y
acepta rangos para correr varios procesos en paralelo (un cuadro toma unos
400 ms y son 840 por formato). El armado final es ffmpeg: H.264 con audio AAC,
30 cuadros, 28 segundos.

El video sale en los mismos tres formatos que las piezas: `historia`
(1080 × 1920, Reels e historias), `vertical` (1080 × 1350, feed) y `cuadrado`
(1080 × 1080, Explorar y Marketplace). No es un recorte: los bloques se anclan
al área útil de cada lienzo, que en 9:16 descuenta los 250 px de arriba, los
640 de abajo y los 150 de la derecha que tapa la interfaz de Reels.

Ningún formato es el recorte de otro: el texto se mide primero y la fotografía
se estira hasta donde empieza el pie.

**Ninguna foto se agranda para llenar un hueco.** El motor conoce el tamaño real
de cada imagen (`fotoDe` en `datos/proyectos.ts`) y decide la composición con
eso: si la foto no da el lienzo completo, la pieza 06 y las escenas del video
pasan solas a banda sobre el azul, y si tampoco da el ancho, la banda se mete
adentro con margen. Por eso Martín de Solier sale a sangre y Parque Mackenna,
que no tiene ninguna vista exterior, sale en recuadro: es la misma campaña
resuelta con el material que hay, no la misma plantilla estirada.

Qué foto usa cada pieza lo decide el copy del proyecto (`impacto.foto`,
`beneficios.foto`, `ubicacion.foto`, `inversion.foto`, `conversion.foto`,
`arquitectura.fotos` y `arquitectura.planos` para el video), no el orden del
arreglo de imágenes.

## Reglas que no se rompen

- **No se inventa nada**: ni metros, ni distancias, ni equipamiento, ni
  condiciones comerciales. Lo que no está en este documento o en el brochure,
  no va en la pieza.
- Las distancias que sí se pueden escribir: «a 5 minutos a pie del metro
  Cerrillos» (Solier) y «a pasos del metro Camino Agrícola» (Mackenna), porque
  las afirma el brochure. Cualquier otra hay que medirla.
- Sin «rentabilidad garantizada», «plusvalía asegurada», «crédito aprobado» ni
  financiamiento que no esté acreditado.
- Precios en UF, siempre con «desde» y con la nota de que están sujetos a
  disponibilidad.
- Los brochures llevan el descargo de la ley 19.472 (imágenes referenciales,
  dimensiones aproximadas). Las piezas lo heredan.
- El contacto es siempre de Cota Clara. Ningún teléfono ni correo de la
  inmobiliaria.
- Nada se publica, ni se activa presupuesto, sin autorización.

## Estado

Los tres proyectos están producidos: 18 piezas y 3 videos cada uno, en los
tres formatos de Meta. Lo que falta no es material, es permiso y dato
confirmado.

## Pendientes antes de publicar

1. **Autorización escrita** de Habite, Santolaya y la inmobiliaria de Parque
   Mackenna para usar renders y fotografías en publicidad de Cota Clara.
2. **Condiciones del arriendo garantizado** de Martín de Solier.
3. **Mes de entrega** de Seminario 775.
4. Render de fachada de Seminario 775 en alta resolución.
5. Decidir dónde aterriza el lead: formulario nativo de Meta o
   `www.cotaclara.cl` con el formulario del sitio (que ya guarda en D1, avisa
   por correo y entra solo al CRM).
6. Pistas musicales de Parque Mackenna y Martín de Solier. La de Seminario
   775 («Ñuñoa New Chapter») ya está montada en sus tres videos; en los otros
   dos va la misma, marcada como provisoria en el nombre del archivo.
7. Nombre de la inmobiliaria de Parque Mackenna, y una vista exterior del
   edificio: el brochure no trae ninguna, así que sus piezas se armaron con
   los espacios comunes.
