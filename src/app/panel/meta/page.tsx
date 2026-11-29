import { exigirGestionPagina } from '@/lib/gestion/acceso';
import { listarContenidosMeta, listarPropiedadesMeta } from '@/lib/gestion/meta';
import { diaEditorialMeta, esEnteroPositivoMeta } from '@/lib/gestion/meta-modelo';
import { MetaPanel } from './MetaPanel';

export default async function MetaPage({ searchParams }: { searchParams: Promise<{ propiedad?: string | string[] }> }) {
  await exigirGestionPagina('meta');
  const [{ propiedad }, propiedades, lista] = await Promise.all([searchParams, listarPropiedadesMeta(), listarContenidosMeta()]);
  const valor = typeof propiedad === 'string' ? Number(propiedad) : null;
  const propiedadInicial = esEnteroPositivoMeta(valor) && propiedades.some((p) => p.id === valor) ? valor : null;
  const listaPropiedad = propiedadInicial ? await listarContenidosMeta(propiedadInicial) : null;
  const contenidos = listaPropiedad
    ? [...new Map([...lista.contenidos, ...listaPropiedad.contenidos].map((post) => [post.id, post])).values()]
    : lista.contenidos;
  return <MetaPanel key={propiedadInicial ?? 'general'} contenidos={contenidos} propiedades={propiedades} propiedadInicial={propiedadInicial}
    hoy={diaEditorialMeta()} listaParcial={lista.listaParcial} />;
}
