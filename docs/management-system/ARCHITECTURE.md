# Arquitectura

```mermaid
flowchart LR
  A[Acceso Corporativo] --> P[Panel y sesión D1]
  P --> I[Inventario existente]
  P --> D[Difusión inmobiliaria]
  P --> M[Meta Manager]
  I --> D
  I --> M
  I --> R[Fotos de propiedades en R2]
  D --> L[Revisiones y eventos de difusión en D1]
  D --> X[Muestra XML privada ChilePropiedades]
  M --> E[Borradores, fotos y agenda en D1]
  M --> B[Bitácora existente]
```

El panel conserva sus guardas de sesión. Los nuevos módulos tienen interruptores independientes y verifican su acceso también en API. Los administradores registran acciones de Difusión y los editores revisan fichas y validaciones. El calendario editorial trabaja con ambos roles dentro de la organización existente.

## Datos

| Entidad | Responsabilidad |
| --- | --- |
| `propiedades`, `propiedad_fotos` | Fuente maestra y medios del inventario. |
| `gestion_difusion_revisiones` | Huella y número ascendente de cada revisión observada durante el flujo de difusión. |
| `gestion_difusion_eventos` | Canal, acción, resultado local, actor y fecha. Una solicitud idempotente por canal. |
| `gestion_meta_contenidos` | Borrador, fuente inmobiliaria opcional, autor, formato, versión y texto. |
| `gestion_meta_fotos` | Referencias ordenadas a fotos existentes, con protección ante eliminaciones posteriores. |
| `gestion_meta_destinos` | Resultado por Facebook o Instagram, fecha UTC de programación y zona `America/Santiago`. |
| `log_eventos` | Registro de actividad editorial sin copiar el cuerpo de las publicaciones. |

Difusión registra los resultados locales de cada operación con comparación de huella y último evento. El estado visible de Cota Clara sale del inventario. Los avisos declarados en Marketplace son registros manuales. Las simulaciones representan una prueba interna del ciclo.

Meta guarda el borrador y sus destinos en D1. La versión detecta escrituras concurrentes. Los ensayos procesados cambian el estado de sus destinos en una operación local. La hora se interpreta antes de programar y se conserva UTC y la zona original.

La lista y el calendario cargan hasta 150 contenidos. Los que tienen un destino programado aparecen primero. El procesamiento local revisa hasta 20 contenidos vencidos por solicitud. La misma huella de creación permite recuperar un resultado tras un corte de conexión y rechaza una segunda intención con el mismo identificador.

## Conexiones posteriores

Los registros locales sirven para probar el flujo comercial. Antes de transmitir a un portal, cada conector requiere su cuenta autorizada, configuración por ambiente y revisión de contrato. El motor remoto requerirá un outbox transaccional, un despachador, reintentos con deduplicación, conciliación para resultados ambiguos y captura de estado observado. Mantener las publicaciones remotas fuera del modelo de resultados locales evita presentar un ensayo como un aviso visible.
