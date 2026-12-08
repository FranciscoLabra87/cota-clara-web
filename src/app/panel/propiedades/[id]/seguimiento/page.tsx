import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CrmTablero } from '@/features/crm/componentes/CrmTablero';
import { filaActividad, filaInteresado, tareasAbiertasDeInteresados } from '@/features/crm/filas';
import { segmentos, tituloPropiedad } from '@/data/properties';
import { esAdmin } from '@/lib/auth';
import { actividadesDe, interesadosDe, resumenes } from '@/features/crm/servidor';
import { horaDeChile } from '@/lib/fecha';
import { exigirEquipo } from '@/lib/guardias';
import { idDeRuta } from '@/lib/panel-api';
import { propiedadPorId } from '@/lib/propiedades';
import { listarTareas } from '@/lib/tareas';
import { visitasPorPropiedad } from '@/lib/visitas';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export default async function SeguimientoPage({ params }: Params) {
  const sesion = await exigirEquipo();
  const id = idDeRuta((await params).id);
  if (!id) notFound();

  const propiedad = await propiedadPorId(id);
  if (!propiedad) notFound();

  const [interesados, actividades, resumen, visitas, tareas] = await Promise.all([
    interesadosDe(id),
    actividadesDe(id),
    resumenes(id),
    visitasPorPropiedad(),
    listarTareas({ propiedadId: id }),
  ]);

  const datos = resumen.get(id);
  const ultimo = datos?.ultimo ? { ...datos.ultimo, cuando: horaDeChile(datos.ultimo.fecha) } : null;

  return (
    <>
      <Link className="panel__volver" href="/panel/crm/propiedades">
        ← Volver a seguimiento por propiedad
      </Link>
      <CrmTablero
        propiedad={{
          id,
          titulo: tituloPropiedad(propiedad),
          segmento: segmentos[propiedad.condicion].label,
          publicada: propiedad.estado === 'PUBLICADA',
          slug: propiedad.slug,
        }}
        numeros={{
          visitasWeb: visitas.get(id)?.total ?? 0,
          visitasSemana: visitas.get(id)?.semana ?? 0,
          interesados: datos?.interesados ?? 0,
          activos: datos?.activos ?? 0,
          llamadas: datos?.llamadas ?? 0,
          visitasFisicas: datos?.visitas ?? 0,
        }}
        ultimo={ultimo}
        interesados={interesados.map(filaInteresado)}
        actividades={actividades.map(filaActividad)}
        tareas={tareasAbiertasDeInteresados(tareas)}
        usuarioId={sesion.usuario_id}
        esAdmin={esAdmin(sesion.rol)}
      />
    </>
  );
}
