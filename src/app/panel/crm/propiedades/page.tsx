import { CrmNavegacion } from '@/features/crm/componentes/CrmNavegacion';
import { CrmPropiedades, type FilaPropiedadCrm } from '@/features/crm/componentes/CrmPropiedades';
import { tituloPropiedad, ubicacionTexto } from '@/data/properties';
import { nombreActividad } from '@/features/crm/modelo';
import { resumenes } from '@/features/crm/servidor';
import { horaDeChile } from '@/lib/fecha';
import { exigirEquipo } from '@/lib/guardias';
import { propiedadesDelPanel } from '@/lib/propiedades';
import { visitasPorPropiedad } from '@/lib/visitas';

export const dynamic = 'force-dynamic';

export default async function CrmPropiedadesPage() {
  await exigirEquipo();

  const [propiedades, numeros, visitas] = await Promise.all([propiedadesDelPanel(), resumenes(), visitasPorPropiedad()]);

  // Arriba las que tuvieron movimiento más reciente; después las que tienen
  // interesados sin contacto registrado, y al final las que no tienen nada.
  const filas: FilaPropiedadCrm[] = propiedades
    .map((p) => ({ p, r: numeros.get(p.id), v: visitas.get(p.id) }))
    .sort((a, b) => {
      const fa = a.r?.ultimo?.fecha ?? '';
      const fb = b.r?.ultimo?.fecha ?? '';
      if (fa !== fb) return fb.localeCompare(fa);
      return (b.r?.activos ?? 0) - (a.r?.activos ?? 0);
    })
    .map(({ p, r, v }) => ({
      id: p.id,
      titulo: tituloPropiedad(p),
      referencia: p.slug,
      ubicacion: ubicacionTexto(p),
      segmento: p.condicion,
      publicada: p.estado === 'PUBLICADA',
      activos: r?.activos ?? 0,
      interesados: r?.interesados ?? 0,
      llamadas: r?.llamadas ?? 0,
      visitas: r?.visitas ?? 0,
      visitasWeb: v?.total ?? 0,
      visitasSemana: v?.semana ?? 0,
      ultimo: r?.ultimo ? {
        tipo: nombreActividad(r.ultimo.tipo),
        equipo: r.ultimo.usuarioNombre ?? 'Sitio web',
        interesado: r.ultimo.interesadoNombre,
        cuando: horaDeChile(r.ultimo.fecha),
      } : null,
    }));

  return (
    <>
      <h1 className="panel__title">Seguimiento por propiedad</h1>
      <p className="panel__intro">
        Encuentra una propiedad y revisa sus interesados, las visitas y el último contacto.
      </p>
      <CrmNavegacion actual="propiedades" />
      <CrmPropiedades propiedades={filas} />
    </>
  );
}
