-- Esquema del acceso corporativo de Cota Clara (Cloudflare D1).
--
--   Local:  npm run db:local-schema
--   Remoto: npm run db:schema
--
-- Es la versión reducida del sistema de AG Casco Histórico: allá el padrón de
-- socios existe sin cuenta, así que `socios` y `usuarios` van separados. Acá
-- cada persona con acceso es una cuenta, y basta una tabla.

PRAGMA foreign_keys = ON;

-- Personas con acceso al panel. ADMIN gestiona usuarios; EDITOR no. BROKER es
-- el corredor externo que promociona nuestras propiedades: entra a fichas,
-- proyectos, tareas y a las solicitudes que trajo su propio enlace.
CREATE TABLE IF NOT EXISTS usuarios (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  rut_norm          TEXT NOT NULL UNIQUE,         -- sin puntos ni guion, en mayúsculas
  nombre            TEXT NOT NULL,
  email             TEXT,
  rol               TEXT NOT NULL CHECK(rol IN ('ADMIN','EDITOR','BROKER')),
  password_hash     TEXT NOT NULL,                -- PBKDF2-SHA256, 100.000 iteraciones
  password_salt     TEXT NOT NULL,
  password_temporal INTEGER NOT NULL DEFAULT 1,   -- 1 = debe cambiarla al entrar
  intentos_fallidos INTEGER NOT NULL DEFAULT 0,
  bloqueado_hasta   TEXT,
  ultimo_login      TEXT,
  activo            INTEGER NOT NULL DEFAULT 1,
  creado_en         TEXT NOT NULL DEFAULT (datetime('now')),
  codigo_broker     TEXT                          -- solo los BROKER: va en su enlace ?b=CODIGO
);
-- Único solo entre los que tienen código: el equipo lo deja en NULL.
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_codigo_broker
  ON usuarios(codigo_broker) WHERE codigo_broker IS NOT NULL;

-- Sesiones activas. En la base se guarda solo el SHA-256 del token: si la
-- tabla se filtra, no se pueden secuestrar sesiones.
CREATE TABLE IF NOT EXISTS sesiones (
  token      TEXT PRIMARY KEY,
  usuario_id INTEGER NOT NULL,
  ip         TEXT,
  user_agent TEXT,
  creada_en  TEXT NOT NULL DEFAULT (datetime('now')),
  expira_en  TEXT NOT NULL,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_sesiones_usuario ON sesiones(usuario_id);
CREATE INDEX IF NOT EXISTS idx_sesiones_expira ON sesiones(expira_en);

-- Bitácora. El índice por (accion, ip, fecha) es el que usa el freno por IP
-- del login, que cuenta los LOGIN_FAIL recientes de una misma conexión.
CREATE TABLE IF NOT EXISTS log_eventos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER,
  accion     TEXT NOT NULL,                       -- LOGIN_OK, LOGIN_FAIL, USUARIO_CREADO, ...
  detalle    TEXT,                                -- JSON
  ip         TEXT,
  fecha      TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_log_fecha ON log_eventos(fecha);
CREATE INDEX IF NOT EXISTS idx_log_accion_ip_fecha ON log_eventos(accion, ip, fecha);

-- ─────────────────────────────────────────────────────────────────────
-- Inventario de propiedades (etapa 2 del panel)
-- ─────────────────────────────────────────────────────────────────────

-- Los campos que en TypeScript eran arreglos (etiquetas, descripción,
-- características) se guardan como JSON en TEXT: son listas cortas de texto
-- que nunca se consultan por elemento, así que una tabla aparte solo
-- complicaría las lecturas.
CREATE TABLE IF NOT EXISTS propiedades (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  slug             TEXT NOT NULL UNIQUE,
  titulo           TEXT NOT NULL DEFAULT '',
  -- Los tres últimos están reservados: el CHECK los acepta para no tener que
  -- reconstruir la tabla de nuevo cuando se usen (ver 20261130_comercial.sql).
  tipo             TEXT NOT NULL CHECK(tipo IN ('departamento','casa','oficina','local','kiosko','bodega','galpon','terreno')),
  operacion        TEXT NOT NULL CHECK(operacion IN ('venta','arriendo')),
  comuna           TEXT NOT NULL,
  sector           TEXT NOT NULL DEFAULT '',
  latitud          REAL,
  longitud         REAL,
  precio_valor     INTEGER NOT NULL,
  precio_moneda    TEXT NOT NULL CHECK(precio_moneda IN ('UF','CLP')),
  precio_periodo   TEXT,                                  -- 'mes' en arriendo
  precio_desde     INTEGER NOT NULL DEFAULT 0 CHECK(precio_desde IN (0, 1)),
  dormitorios      INTEGER NOT NULL DEFAULT 0,
  banos            INTEGER NOT NULL DEFAULT 0,
  estacionamientos INTEGER NOT NULL DEFAULT 0,
  bodegas          INTEGER NOT NULL DEFAULT 0,
  superficie_util  INTEGER NOT NULL DEFAULT 0,
  superficie_total INTEGER NOT NULL DEFAULT 0,
  terreno          INTEGER,
  -- Medidas del terreno en metros, con decimales. Van aparte de los m2 porque
  -- no se deducen de ellos: 300 m2 pueden ser 10 x 30 o 15 x 20.
  frente           REAL,
  fondo            REAL,
  piso             INTEGER,
  orientacion      TEXT NOT NULL DEFAULT '',
  anio             INTEGER NOT NULL DEFAULT 0,
  gastos_comunes   INTEGER,
  etiquetas        TEXT NOT NULL DEFAULT '[]',            -- JSON
  resumen          TEXT NOT NULL DEFAULT '',
  descripcion      TEXT NOT NULL DEFAULT '[]',            -- JSON, un párrafo por elemento
  caracteristicas  TEXT NOT NULL DEFAULT '[]',            -- JSON
  destacada        INTEGER NOT NULL DEFAULT 0,
  publicada        TEXT NOT NULL,                         -- fecha YYYY-MM-DD
  -- BORRADOR no aparece en el sitio público: permite dejar una ficha a medias.
  estado           TEXT NOT NULL DEFAULT 'BORRADOR' CHECK(estado IN ('BORRADOR','PUBLICADA')),
  -- Baja lógica: NULL = activa; con fecha, dada de baja (fuera del sitio y del
  -- inventario corriente, pero reactivable desde el panel sin perder nada).
  baja_en          TEXT,
  -- La línea de trabajo: nuevo = Proyectos de inversión, usado = Retail,
  -- comercial = Comercial. Cada una tiene su página pública.
  condicion        TEXT NOT NULL DEFAULT 'usado' CHECK(condicion IN ('nuevo','usado','comercial')),
  -- Un único MP4 público por propiedad. La clave apunta al prefijo privado
  -- videos-propiedades/ del bucket R2 y nunca se expone directamente.
  video_clave      TEXT,
  -- Folleto público con clave privada y descarga controlada por publicación.
  folleto_clave    TEXT,
  -- Las dos siguientes existen en las bases local y de producción desde antes,
  -- están vacías y no las lee ningún código. Van acá para que una base nueva
  -- tenga las mismas columnas que las que ya corren.
  disponibilidad_confirmada_en TEXT,
  entrega_estimada TEXT,
  -- La primera foto y cuántas hay, desnormalizadas desde propiedad_fotos. Los
  -- listados muestran solo la portada: leerlas de acá evita recorrer todas las
  -- fotos de todo el inventario en cada render (ver 20261208_portada.sql).
  -- Las mantiene recalcularPortada() al subir, borrar y reordenar.
  portada_clave    TEXT,
  portada_alt      TEXT NOT NULL DEFAULT '',
  fotos_total      INTEGER NOT NULL DEFAULT 0,
  -- Ilustración SVG de reemplazo mientras la propiedad no tenga fotos.
  ilustracion_seed INTEGER NOT NULL DEFAULT 1,
  ilustracion_tono TEXT NOT NULL DEFAULT 'dia' CHECK(ilustracion_tono IN ('dia','atardecer')),
  creado_en        TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en   TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_propiedades_estado ON propiedades(estado, publicada DESC);
CREATE INDEX IF NOT EXISTS idx_propiedades_destacada ON propiedades(estado, destacada);
CREATE INDEX IF NOT EXISTS idx_propiedades_condicion ON propiedades(estado, condicion, publicada DESC);

-- Fotos en R2. En la base va solo la clave del objeto; los bytes nunca pasan
-- por acá y se sirven por /fotos/.
CREATE TABLE IF NOT EXISTS propiedad_fotos (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  propiedad_id INTEGER NOT NULL,
  clave        TEXT NOT NULL UNIQUE,
  alt          TEXT NOT NULL DEFAULT '',
  orden        INTEGER NOT NULL DEFAULT 0,
  creada_en    TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_fotos_propiedad ON propiedad_fotos(propiedad_id, orden);

-- Solicitudes que llegan por los formularios del sitio. Se guardan antes de
-- intentar el correo. El correo es solo el aviso y esta tabla es el registro,
-- así una solicitud no se pierde aunque el envío falle o no esté configurado.
-- La ip sirve para frenar a quien manda muchas seguidas y se borra con la fila.
CREATE TABLE IF NOT EXISTS solicitudes (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  variante  TEXT NOT NULL DEFAULT 'contacto' CHECK(variante IN ('contacto','tasacion','visita')),
  nombre    TEXT NOT NULL,
  email     TEXT NOT NULL,
  telefono  TEXT NOT NULL DEFAULT '',
  tipo      TEXT NOT NULL DEFAULT '',
  comuna    TEXT NOT NULL DEFAULT '',
  motivo    TEXT NOT NULL DEFAULT '',
  fecha     TEXT NOT NULL DEFAULT '',
  mensaje   TEXT NOT NULL DEFAULT '',
  propiedad TEXT NOT NULL DEFAULT '',
  correo    TEXT NOT NULL DEFAULT 'pendiente' CHECK(correo IN ('pendiente','enviado','sin-configurar','error')),
  estado    TEXT NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','enviando','error','respondida')),
  respuesta_texto TEXT NOT NULL DEFAULT '',
  nota_respuesta TEXT NOT NULL DEFAULT '',
  respuesta_clave TEXT,
  respuesta_email_id TEXT,
  respuesta_intentada_en TEXT,
  respondida_en TEXT,
  respondida_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
  broker_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,  -- el broker cuyo enlace la trajo
  origen    TEXT NOT NULL DEFAULT '',             -- utm_*, fbclid y sitio que la mandó
  ip        TEXT,
  creada_en TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_solicitudes_creada ON solicitudes(creada_en);
CREATE INDEX IF NOT EXISTS idx_solicitudes_ip ON solicitudes(ip, creada_en);
CREATE INDEX IF NOT EXISTS idx_solicitudes_broker ON solicitudes(broker_id, creada_en);

-- Visitas a las fichas públicas, sumadas por día. Una fila por propiedad y
-- por día, no una por visita: así la tabla crece con el calendario y no con
-- el tráfico, y no guarda nada de quién visitó.
CREATE TABLE IF NOT EXISTS propiedad_visitas (
  propiedad_id INTEGER NOT NULL,
  dia          TEXT NOT NULL,                   -- YYYY-MM-DD en hora de Chile
  total        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (propiedad_id, dia),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_visitas_dia ON propiedad_visitas(dia);

-- Clics en los botones de contacto de las fichas, sumados igual que las
-- visitas: una fila por propiedad, día y acción. La acción no lleva CHECK a
-- propósito: la lista cerrada vive en src/lib/clics-acciones.ts, y sumar una
-- no obliga a reconstruir la tabla.
CREATE TABLE IF NOT EXISTS propiedad_clics (
  propiedad_id INTEGER NOT NULL,
  dia          TEXT NOT NULL,                   -- YYYY-MM-DD en hora de Chile
  accion       TEXT NOT NULL,                   -- whatsapp, llamar, visita, compartir
  total        INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (propiedad_id, dia, accion),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_clics_dia ON propiedad_clics(dia);

-- Antecedentes técnicos de cada propiedad, para la ficha técnica que se genera
-- desde el panel. Van en su propia tabla y no en propiedades a propósito: el
-- sitio público nunca lee esta tabla, así que nada de acá (el rol, el avalúo,
-- las observaciones internas) puede salir en una página pública por descuido.
CREATE TABLE IF NOT EXISTS propiedad_ficha (
  propiedad_id   INTEGER PRIMARY KEY,
  datos          TEXT NOT NULL DEFAULT '{}',
  actualizada_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE
);

-- Drive interno: fotos, videos y documentos del equipo, en R2 bajo el
-- prefijo drive/. Cada usuario sube a su carpeta y todos ven todas.
-- La fila se crea al empezar la subida (estado 'subiendo') con el tamaño
-- declarado: así la cuota cuenta también lo que se está subiendo y dos
-- subidas en paralelo no pueden pasarse del límite entre las dos.
CREATE TABLE IF NOT EXISTS drive_archivos (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER,                           -- dueño: su carpeta
  clave      TEXT NOT NULL UNIQUE,              -- objeto en R2
  nombre     TEXT NOT NULL,                     -- nombre original, con la ruta si vino de una carpeta
  tipo       TEXT NOT NULL,                     -- Content-Type fijado por el servidor según la extensión
  tamano     INTEGER NOT NULL,
  estado     TEXT NOT NULL DEFAULT 'subiendo' CHECK(estado IN ('subiendo','listo')),
  upload_id  TEXT,                              -- id de la subida por partes de R2, mientras dura
  creado_en  TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_drive_usuario ON drive_archivos(usuario_id, estado, creado_en);
CREATE INDEX IF NOT EXISTS idx_drive_estado ON drive_archivos(estado, creado_en);

-- CRM del panel: interesados de cada propiedad y su historial de llamadas,
-- visitas físicas, mensajes, notas y cambios de etapa.
CREATE TABLE IF NOT EXISTS crm_interesados (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  propiedad_id   INTEGER NOT NULL,
  nombre         TEXT NOT NULL,
  telefono       TEXT NOT NULL DEFAULT '',
  email          TEXT NOT NULL DEFAULT '',
  etapa          TEXT NOT NULL DEFAULT 'nuevo'
                 CHECK(etapa IN ('nuevo','contactado','agendada','visito','negociacion','cerrado','descartado')),
  origen         TEXT NOT NULL DEFAULT 'manual' CHECK(origen IN ('manual','formulario')),
  solicitud_id   INTEGER UNIQUE,                -- la solicitud del sitio que lo creó, si vino del formulario
  creado_por     INTEGER,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE,
  FOREIGN KEY (solicitud_id) REFERENCES solicitudes(id) ON DELETE SET NULL,
  FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_crm_interesados_propiedad ON crm_interesados(propiedad_id, etapa);

CREATE TABLE IF NOT EXISTS crm_actividades (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  interesado_id INTEGER NOT NULL,
  tipo          TEXT NOT NULL CHECK(tipo IN ('llamada','visita','mensaje','nota','etapa')),
  detalle       TEXT NOT NULL DEFAULT '',       -- lo que dijo el cliente; en 'etapa', la etapa nueva
  usuario_id    INTEGER,                        -- quién del equipo; NULL si la anotó el sitio
  fecha         TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (interesado_id) REFERENCES crm_interesados(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_crm_actividades_interesado ON crm_actividades(interesado_id, fecha);
CREATE INDEX IF NOT EXISTS idx_crm_actividades_tipo ON crm_actividades(tipo, fecha);

-- Tareas del equipo, con responsable, fecha límite y enlace opcional a una
-- propiedad o a un interesado del CRM.
CREATE TABLE IF NOT EXISTS tareas (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  titulo         TEXT NOT NULL,
  detalle        TEXT NOT NULL DEFAULT '',
  estado         TEXT NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','en_curso','hecha')),
  responsable_id INTEGER,                       -- NULL: sin asignar
  vence_en       TEXT,                          -- fecha AAAA-MM-DD, opcional
  propiedad_id   INTEGER,
  interesado_id  INTEGER,
  creado_por     INTEGER,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now')),
  completada_en  TEXT,
  FOREIGN KEY (responsable_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE SET NULL,
  FOREIGN KEY (interesado_id) REFERENCES crm_interesados(id) ON DELETE SET NULL,
  FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_tareas_estado ON tareas(estado, vence_en);
CREATE INDEX IF NOT EXISTS idx_tareas_responsable ON tareas(responsable_id, estado);
CREATE INDEX IF NOT EXISTS idx_tareas_interesado ON tareas(interesado_id);

-- Agenda de leads (/panel/leads): los interesados que llegan por fuera del
-- sitio, como los chats del Marketplace, con lo que contestaron, qué hacer y
-- cuándo volver a contactarlos. Sin CHECK a propósito: estado y canal se
-- validan en agenda-leads.ts, así sumar uno no obliga a reconstruir la tabla.
CREATE TABLE IF NOT EXISTS agenda_leads (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre         TEXT NOT NULL,
  telefono       TEXT NOT NULL DEFAULT '',
  email          TEXT NOT NULL DEFAULT '',
  canal          TEXT NOT NULL DEFAULT 'marketplace',  -- por dónde llegó
  aviso          TEXT NOT NULL DEFAULT '',             -- el aviso por el que escribió, como se llama allá
  propiedad_id   INTEGER,
  interesado_id  INTEGER,                              -- su tarjeta en el CRM, si tiene
  respuestas     TEXT NOT NULL DEFAULT '',             -- lo que contestó, una línea por dato
  nota           TEXT NOT NULL DEFAULT '',             -- qué hay que hacer
  estado         TEXT NOT NULL DEFAULT 'pendiente',    -- pendiente, contactado, agendado, descartado
  proximo        TEXT,                                 -- fecha AAAA-MM-DD del próximo contacto
  responsable_id INTEGER,
  creado_por     INTEGER,
  creado_en      TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE SET NULL,
  FOREIGN KEY (interesado_id) REFERENCES crm_interesados(id) ON DELETE SET NULL,
  FOREIGN KEY (responsable_id) REFERENCES usuarios(id) ON DELETE SET NULL,
  FOREIGN KEY (creado_por) REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_agenda_leads_proximo ON agenda_leads(estado, proximo);

-- ─────────────────────────────────────────────────────────────────────
-- Stock por unidades de los proyectos nuevos
-- ─────────────────────────────────────────────────────────────────────
--
-- Un proyecto no es una tabla nueva: es una propiedad con condicion = 'nuevo'.
-- Las tipologías y las unidades cuelgan de ella, así que slug, fotos, mapa,
-- CRM, visitas, fichas y SEO siguen funcionando sin tocarse. El precio "desde"
-- tampoco lleva columna propia: se escribe en propiedades.precio_valor con el
-- mínimo de las unidades disponibles, que es lo que ya leen el listado, las
-- tarjetas, los filtros, el sitemap y los dos PDF.

-- El modelo de planta que se repite en varias unidades (2D/2B, 3D/2B). Los m2
-- de la tipología son los del modelo; los de cada unidad pueden diferir.
CREATE TABLE IF NOT EXISTS tipologias (
  id                 INTEGER PRIMARY KEY AUTOINCREMENT,
  propiedad_id       INTEGER NOT NULL,
  codigo             TEXT NOT NULL,                  -- '2D/2B'
  dormitorios        INTEGER NOT NULL DEFAULT 0,
  banos              INTEGER NOT NULL DEFAULT 0,
  superficie_util    REAL NOT NULL DEFAULT 0,
  superficie_terraza REAL NOT NULL DEFAULT 0,
  plano_clave        TEXT,                           -- objeto en R2, como las fotos
  orden              INTEGER NOT NULL DEFAULT 0,
  UNIQUE (propiedad_id, codigo),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_tipologias_propiedad ON tipologias(propiedad_id, orden);

-- Una fila por unidad vendible. El numero es el que usa la inmobiliaria en su
-- planilla y es la clave con la que se vuelve a importar la misma unidad, así
-- que una carga repetida actualiza en vez de duplicar.
CREATE TABLE IF NOT EXISTS unidades (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  propiedad_id     INTEGER NOT NULL,
  tipologia_id     INTEGER,
  numero           TEXT NOT NULL,                    -- '302'
  piso             INTEGER,
  orientacion      TEXT NOT NULL DEFAULT '',
  superficie_util  REAL NOT NULL DEFAULT 0,
  superficie_total REAL NOT NULL DEFAULT 0,
  precio_uf        INTEGER NOT NULL,
  descuento_pct    REAL NOT NULL DEFAULT 0,
  estacionamientos INTEGER NOT NULL DEFAULT 0,
  bodegas          INTEGER NOT NULL DEFAULT 0,
  estado           TEXT NOT NULL DEFAULT 'disponible'
                   CHECK(estado IN ('disponible','reservada','vendida','bloqueada')),
  actualizado_en   TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (propiedad_id, numero),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE,
  FOREIGN KEY (tipologia_id) REFERENCES tipologias(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_unidades_propiedad ON unidades(propiedad_id, estado, precio_uf);
CREATE INDEX IF NOT EXISTS idx_unidades_tipologia ON unidades(tipologia_id, estado);

-- Registro de lo que se publicó en redes, para no publicar dos veces lo mismo.
-- La fila se escribe en 'publicando' antes de llamar a Meta, porque
-- `media_publish` no es idempotente. Ver db/migrations/20261201_redes.sql.
CREATE TABLE IF NOT EXISTS redes_publicaciones (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  propiedad_id INTEGER NOT NULL,
  red          TEXT NOT NULL CHECK(red IN ('instagram','facebook')),
  estado       TEXT NOT NULL DEFAULT 'publicando'
               CHECK(estado IN ('publicando','publicada','error')),
  tono         TEXT NOT NULL DEFAULT '',
  texto        TEXT NOT NULL,
  fotos        TEXT NOT NULL DEFAULT '[]',
  post_id      TEXT,
  contenedor   TEXT,
  error        TEXT,
  usuario_id   INTEGER,
  creada_en    TEXT NOT NULL DEFAULT (datetime('now')),
  publicada_en TEXT,
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE CASCADE,
  FOREIGN KEY (usuario_id) REFERENCES usuarios(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_redes_publicaciones_propiedad
  ON redes_publicaciones(propiedad_id, red, estado);

-- Tablero de marketing (/panel/marketing). Ver db/migrations/20261213_marketing.sql.

-- Formularios instantáneos de la Página. `propiedad_id` lo elige el equipo en
-- el tablero: es la ficha a cuyo CRM entran los contactos de ese formulario.
CREATE TABLE IF NOT EXISTS meta_formularios (
  id              TEXT PRIMARY KEY,               -- id del formulario en Meta
  nombre          TEXT NOT NULL DEFAULT '',
  estado          TEXT NOT NULL DEFAULT '',       -- ACTIVE, ARCHIVED, ...
  preguntas       TEXT NOT NULL DEFAULT '[]',     -- JSON [{clave, etiqueta, tipo}]
  introduccion    TEXT NOT NULL DEFAULT '',       -- lo que dice la primera pantalla
  contactos_meta  INTEGER NOT NULL DEFAULT 0,     -- leads_count que informa Meta
  propiedad_id    INTEGER,
  creado_en       TEXT,
  actualizado_en  TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (propiedad_id) REFERENCES propiedades(id) ON DELETE SET NULL
);

-- Cada persona que envió un formulario de Meta. Meta los guarda solo 90 días,
-- así que acá quedan para siempre. `interesado_id` es su tarjeta en el CRM.
CREATE TABLE IF NOT EXISTS meta_contactos (
  id              TEXT PRIMARY KEY,               -- id del lead en Meta
  formulario_id   TEXT NOT NULL,
  anuncio_id      TEXT,
  anuncio_nombre  TEXT NOT NULL DEFAULT '',
  campana_nombre  TEXT NOT NULL DEFAULT '',
  plataforma      TEXT NOT NULL DEFAULT '',       -- fb, ig
  organico        INTEGER NOT NULL DEFAULT 0,
  nombre          TEXT NOT NULL DEFAULT '',
  telefono        TEXT NOT NULL DEFAULT '',
  email           TEXT NOT NULL DEFAULT '',
  respuestas      TEXT NOT NULL DEFAULT '[]',     -- JSON [{pregunta, respuesta}]
  interesado_id   INTEGER UNIQUE,
  creado_en       TEXT NOT NULL,                  -- cuándo lo envió, UTC
  recibido_en     TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (interesado_id) REFERENCES crm_interesados(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_meta_contactos_creado ON meta_contactos(creado_en);
CREATE INDEX IF NOT EXISTS idx_meta_contactos_formulario ON meta_contactos(formulario_id, creado_en);

-- Los anuncios de la cuenta, con sus números acumulados de toda su vida.
CREATE TABLE IF NOT EXISTS meta_anuncios (
  id              TEXT PRIMARY KEY,
  nombre          TEXT NOT NULL DEFAULT '',
  estado          TEXT NOT NULL DEFAULT '',       -- effective_status de Meta
  campana_id      TEXT NOT NULL DEFAULT '',
  campana_nombre  TEXT NOT NULL DEFAULT '',
  objetivo        TEXT NOT NULL DEFAULT '',
  conjunto_nombre TEXT NOT NULL DEFAULT '',
  llamada_accion  TEXT NOT NULL DEFAULT '',       -- CALL_NOW, SIGN_UP, ...
  texto           TEXT NOT NULL DEFAULT '',
  formulario_id   TEXT,
  destino_url     TEXT NOT NULL DEFAULT '',
  moneda          TEXT NOT NULL DEFAULT '',
  gasto           REAL NOT NULL DEFAULT 0,
  impresiones     INTEGER NOT NULL DEFAULT 0,
  alcance         INTEGER NOT NULL DEFAULT 0,
  clics           INTEGER NOT NULL DEFAULT 0,
  clics_enlace    INTEGER NOT NULL DEFAULT 0,
  contactos       INTEGER NOT NULL DEFAULT 0,     -- formularios enviados
  llamadas        INTEGER NOT NULL DEFAULT 0,
  conversaciones  INTEGER NOT NULL DEFAULT 0,     -- mensajes iniciados
  creado_en       TEXT,
  actualizado_en  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seguidores por día, en hora de Chile. `seguidores` es la foto del día en que
-- se sincronizó; `nuevos` lo informa Instagram para sus últimos 30 días.
CREATE TABLE IF NOT EXISTS redes_seguidores (
  red        TEXT NOT NULL CHECK(red IN ('instagram','facebook')),
  dia        TEXT NOT NULL,
  seguidores INTEGER,
  seguidos   INTEGER,
  nuevos     INTEGER,
  PRIMARY KEY (red, dia)
);

-- Una sola fila: cuándo se sincronizó y cómo le fue a cada paso.
CREATE TABLE IF NOT EXISTS marketing_sincronizacion (
  id           INTEGER PRIMARY KEY CHECK(id = 1),
  ultima_en    TEXT,
  ultimo_ok_en TEXT,
  pasos        TEXT NOT NULL DEFAULT '[]'         -- JSON [{paso, ok, detalle}]
);

-- Revisión monotónica del inventario que se muestra en las páginas públicas.
-- Los triggers cubren también importaciones y cambios directos en D1.
CREATE TABLE IF NOT EXISTS inventario_publico_revision (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL
);
INSERT OR IGNORE INTO inventario_publico_revision (id, revision) VALUES (1, 0);

CREATE TRIGGER IF NOT EXISTS inventario_propiedades_insert
AFTER INSERT ON propiedades
WHEN NEW.estado = 'PUBLICADA' AND NEW.baja_en IS NULL
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedades_update
AFTER UPDATE ON propiedades
WHEN (OLD.estado = 'PUBLICADA' AND OLD.baja_en IS NULL)
  OR (NEW.estado = 'PUBLICADA' AND NEW.baja_en IS NULL)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedades_delete
AFTER DELETE ON propiedades
WHEN OLD.estado = 'PUBLICADA' AND OLD.baja_en IS NULL
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedad_fotos_insert
AFTER INSERT ON propiedad_fotos
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = NEW.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedad_fotos_update
AFTER UPDATE ON propiedad_fotos
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id IN (OLD.propiedad_id, NEW.propiedad_id) AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_propiedad_fotos_delete
AFTER DELETE ON propiedad_fotos
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = OLD.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_tipologias_insert
AFTER INSERT ON tipologias
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = NEW.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_tipologias_update
AFTER UPDATE ON tipologias
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id IN (OLD.propiedad_id, NEW.propiedad_id) AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_tipologias_delete
AFTER DELETE ON tipologias
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = OLD.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_unidades_insert
AFTER INSERT ON unidades
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = NEW.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_unidades_update
AFTER UPDATE ON unidades
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id IN (OLD.propiedad_id, NEW.propiedad_id) AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;

CREATE TRIGGER IF NOT EXISTS inventario_unidades_delete
AFTER DELETE ON unidades
WHEN EXISTS (
  SELECT 1 FROM propiedades
  WHERE id = OLD.propiedad_id AND estado = 'PUBLICADA' AND baja_en IS NULL
)
BEGIN
  UPDATE inventario_publico_revision SET revision = revision + 1 WHERE id = 1;
END;
