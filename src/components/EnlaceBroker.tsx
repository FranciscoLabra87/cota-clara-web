import { CopiarEnlace } from './CopiarEnlace';
import { site } from '@/data/site';
import { PARAM_BROKER } from '@/lib/broker-codigo';

/**
 * El enlace de difusión del broker. Cualquier dirección del sitio con
 * `?b=CODIGO` sirve: lo que llegue por un formulario abierto en esa visita
 * queda a su nombre. Acá se muestra el del listado, que es el que más se
 * comparte; en Fichas hay un botón para copiar el de cada propiedad.
 */
export function EnlaceBroker({ codigo }: { codigo: string }) {
  const enlace = `${site.url}/propiedades?${PARAM_BROKER}=${codigo}`;

  return (
    <div className="panel__enlace">
      <p className="panel__enlace-titulo">Tu enlace de difusión</p>
      <p className="panel__enlace-valor">{enlace}</p>
      <p className="panel__enlace-nota">
        Compártelo así, o agrega{' '}
        <code>
          ?{PARAM_BROKER}={codigo}
        </code>{' '}
        a cualquier dirección del sitio. Las solicitudes que lleguen desde él quedan registradas a tu nombre y las ves en
        Solicitudes.
      </p>
      <CopiarEnlace enlace={enlace} />
    </div>
  );
}
