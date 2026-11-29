import Link from 'next/link';
import { notFound } from 'next/navigation';
import { tituloPropiedad } from '@/data/properties';
import { exigirGestionPagina } from '@/lib/gestion/acceso';
import { buscarInventarioDifusion, leerDifusion } from '@/lib/gestion/difusion-datos';
import { DifusionPanel } from './DifusionPanel';
import './difusion.css';

type Busqueda = Promise<Record<string, string | string[] | undefined>>;

function enlaceInventario(q: string, pagina: number) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (pagina > 1) params.set('pagina', String(pagina));
  const sufijo = params.toString();
  return sufijo ? `/panel/difusion?${sufijo}` : '/panel/difusion';
}

export default async function DifusionPage({ searchParams }: { searchParams: Busqueda }) {
  const sesion = await exigirGestionPagina('difusion');
  const params = await searchParams;

  if (params.propiedad !== undefined) {
    if (typeof params.propiedad !== 'string' || !/^\d{1,15}$/.test(params.propiedad) || Number(params.propiedad) < 1) notFound();
    const resultado = await leerDifusion(Number(params.propiedad));
    if (!resultado) notFound();
    return <DifusionPanel key={resultado.ficha.id} {...resultado} puedeRegistrar={sesion.rol === 'ADMIN'} />;
  }

  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const pagina = typeof params.pagina === 'string' && /^[1-9]\d{0,4}$/.test(params.pagina) ? Number(params.pagina) : 1;
  const { propiedades, siguiente } = await buscarInventarioDifusion(q, pagina);
  return (
    <div className="difusion">
      <div className="difusion__encabezado">
        <div>
          <h1 className="panel__title">Difusión inmobiliaria</h1>
          <p className="panel__intro">Selecciona una propiedad para revisar sus canales y preparar el aviso.</p>
        </div>
        <Link className="button button--outline button--sm" href="/panel/propiedades">Abrir inventario</Link>
      </div>
      <form className="difusion__busqueda" action="/panel/difusion">
        <label className="field">
          <span className="field__label">Buscar en el inventario</span>
          <input className="field__control" name="q" defaultValue={q} maxLength={100} placeholder="Título, comuna o ID de la ficha" />
        </label>
        <button className="button button--primary button--sm" type="submit">Buscar</button>
      </form>
      {propiedades.length ? (
        <ul className="difusion__inventario">
          {propiedades.map((ficha) => (
            <li key={ficha.id}>
              <Link href={`/panel/difusion?propiedad=${ficha.id}`}>
                <strong>{tituloPropiedad(ficha)}</strong>
                <span>{ficha.comuna} · {ficha.operacion === 'venta' ? 'Venta' : 'Arriendo'}</span>
                <span className="panel__badge">{ficha.estado === 'PUBLICADA' ? 'En Cota Clara' : 'Borrador'}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="panel__card">No se encontraron propiedades.</p>}
      {pagina > 1 || siguiente ? (
        <nav className="difusion__paginacion" aria-label="Páginas del inventario">
          {pagina > 1 && <Link className="button button--outline button--sm" href={enlaceInventario(q, pagina - 1)}>Anterior</Link>}
          <span>Página {pagina}</span>
          {siguiente && <Link className="button button--outline button--sm" href={enlaceInventario(q, pagina + 1)}>Siguiente</Link>}
        </nav>
      ) : null}
    </div>
  );
}
