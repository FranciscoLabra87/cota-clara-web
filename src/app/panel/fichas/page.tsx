import Link from 'next/link';
import { CopiarEnlace } from '@/components/CopiarEnlace';
import { esBroker } from '@/lib/auth';
import { asegurarCodigoBroker } from '@/lib/brokers';
import { PARAM_BROKER } from '@/lib/broker-codigo';
import { site } from '@/data/site';
import { exigirSesion } from '@/lib/guardias';
import { propiedadesDelPanel } from '@/lib/propiedades';
import { tituloPropiedad } from '@/data/properties';
import { formatPrecio } from '@/lib/format';

export const dynamic = 'force-dynamic';

export default async function FichasPage() {
  const sesion = await exigirSesion();
  const propiedades = await propiedadesDelPanel();
  // El broker promociona: cada ficha publicada lleva su enlace con código.
  const codigo = esBroker(sesion.rol) ? await asegurarCodigoBroker(sesion.usuario_id).catch(() => null) : null;
  return <>
    <h1 className="panel__title">Fichas de propiedades</h1>
    <p className="panel__intro">{codigo
      ? 'Arma la ficha comercial de cualquier propiedad para presentarla, y copia su enlace con tu código: las solicitudes que lleguen por ahí quedan a tu nombre.'
      : 'Elige una ficha comercial visual para presentar la propiedad o una ficha técnico-legal con sus antecedentes. Ambas se generan desde los datos del sistema.'}</p>
    <div className="panel__grid">
      {propiedades.map((p) => <article key={p.id} className="panel__card">
        <span className="panel__badge">CC-{p.id} · {p.estado === 'PUBLICADA' ? 'Publicada' : 'Borrador'}</span>
        <h2 className="panel__card-title">{tituloPropiedad(p)}</h2>
        <p className="panel__card-text">{p.comuna} · {formatPrecio(p.precio)}{p.precio.periodo === 'mes' ? ' / mes' : ''}</p>
        <Link className="button button--primary button--sm" href={`/panel/propiedades/${p.id}/ficha/comercial`}>Ficha comercial</Link>
        {codigo
          ? p.estado === 'PUBLICADA'
            ? <CopiarEnlace enlace={`${site.url}/propiedades/${p.slug}?${PARAM_BROKER}=${codigo}`} etiqueta="Copiar mi enlace" />
            : <p className="panel__card-text">Todavía no está publicada: no tiene enlace público.</p>
          : <Link className="button button--outline button--sm" href={`/panel/propiedades/${p.id}/ficha`}>Ficha técnico-legal</Link>}
      </article>)}
    </div>
    {!propiedades.length ? <p>Todavía no hay propiedades.{codigo ? null : <> <Link href="/panel/propiedades/nueva">Crear una propiedad</Link>.</>}</p> : null}
  </>;
}
