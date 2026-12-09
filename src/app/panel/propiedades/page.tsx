import { PropiedadesPanel } from '@/components/PropiedadesPanel';
import { esAdmin } from '@/lib/auth';
import { horaDeChile } from '@/lib/fecha';
import { exigirEquipo } from '@/lib/guardias';
import { filtrosInventarioDesdeUrl } from '@/lib/inventario-panel';
import { propiedadesDelPanel } from '@/lib/propiedades';
import { visitasPorPropiedad } from '@/lib/visitas';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function PanelPropiedadesPage({ searchParams }: Props) {
  const sesion = await exigirEquipo();
  const [propiedades, visitas, busqueda] = await Promise.all([
    propiedadesDelPanel({ incluirBajas: true }),
    visitasPorPropiedad(),
    searchParams,
  ]);
  // La fecha de baja se formatea acá: si la armara el navegador dependería de
  // su zona horaria y el HTML del servidor no calzaría.
  const filas = propiedades.map((p) => ({ ...p, bajaTexto: p.bajaEn ? horaDeChile(p.bajaEn) : null }));
  return (
    <PropiedadesPanel
      propiedades={filas}
      visitas={Object.fromEntries(visitas)}
      admin={esAdmin(sesion.rol)}
      inicial={filtrosInventarioDesdeUrl(busqueda)}
    />
  );
}
