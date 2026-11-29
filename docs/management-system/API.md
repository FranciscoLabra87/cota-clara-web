# API interna

Las rutas usan la sesión de Acceso Corporativo y responden con `Cache-Control: no-store`. Las escrituras requieren el encabezado `Origin` con el mismo origen de la aplicación. Las operaciones son locales y la respuesta confirma cambios en D1.

| Método y ruta | Uso | Rol |
| --- | --- | --- |
| GET `/api/panel/difusion/:id` | Proyección de la ficha, huella actual, último evento de cada canal e historial reciente. | ADMIN, EDITOR |
| POST `/api/panel/difusion/:id` | Registra una acción simulada o un aviso manual. El UUID de solicitud hace idempotente un reintento idéntico. | ADMIN |
| GET `/api/panel/difusion/contratos/chilepropiedades/:id` | Descarga una muestra XML individual de una ficha publicada. | ADMIN, EDITOR |
| GET `/api/panel/meta/posts` | Lista los borradores recientes. Acepta `?propiedad=123`. | ADMIN, EDITOR |
| POST `/api/panel/meta/posts` | Crea un borrador con UUID provisto por el cliente o duplica uno mediante `duplicarId`. | ADMIN, EDITOR |
| PATCH `/api/panel/meta/posts/:id` | Actualiza los campos de un borrador usando su última `revision`. | ADMIN, EDITOR |
| POST `/api/panel/meta/posts/:id` | Programa, cancela o ensaya los destinos seleccionados usando su última revisión. | ADMIN, EDITOR |
| GET `/api/panel/meta/biblioteca?propiedad=123` | Lista las fotos de la ficha seleccionada en orden de inventario. | ADMIN, EDITOR |
| POST `/api/panel/meta/agenda` | Procesa el siguiente lote de ensayos locales cuya fecha ya pasó. | ADMIN, EDITOR |

## Difusión

Ejemplo de una acción simulada. El cliente toma `huella` y `previos` de la última lectura. Cada canal contiene el último ID observado o `null` si aún carece de historial.

```json
{
  "modo": "SIMULADO",
  "accion": "publicar",
  "canales": ["chilepropiedades"],
  "solicitud": "d9371fb0-2320-417c-8b18-ddd72836ae06",
  "huella": "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff",
  "previos": { "chilepropiedades": null }
}
```

Las acciones simuladas son `publicar`, `actualizar`, `pausar`, `reactivar` y `retirar`. Para registrar un aviso de Marketplace usar `modo` igual a `MANUAL`, `estado` igual a `ACTIVO`, `PAUSADO` o `RETIRADO`, y `url` con un enlace de ficha Marketplace. La baja admite `null` en `url`.

## Meta

Ejemplo de un borrador de texto para Facebook.

```json
{
  "id": "d9371fb0-2320-417c-8b18-ddd72836ae06",
  "titulo": "Revisión semanal de inventario",
  "texto": "Conoce las propiedades incorporadas esta semana.",
  "formato": "texto",
  "propiedadId": null,
  "enlace": null,
  "fotoIds": [],
  "plataformas": ["facebook"]
}
```

Para programar un ensayo enviar `accion: "programar"`, `revision`, `plataformas` y `horaLocal` en formato `YYYY-MM-DDTHH:mm`. El servidor convierte la hora de `America/Santiago` a UTC. En una hora repetida por cambio de horario, `ocurrencia` distingue la primera (`1`) y la segunda (`2`). Las acciones `cancelar` y `ensayar` no requieren una hora.

## Respuestas

Las escrituras devuelven `201` al crear, `200` al actualizar o repetir una creación idempotente. Los errores usan `{"error":"mensaje"}`. Entre los estados están `400` para cuerpo o identificador inválido, `401` para autenticación ausente, `403` por permisos u origen, `404` por módulo deshabilitado o registro inexistente, `409` por conflicto de revisión, `413` por cuerpo demasiado grande y `422` por error de validación.
