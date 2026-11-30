import { PropiedadesPanel } from '@/components/PropiedadesPanel';
import { esAdmin } from '@/lib/auth';
import { horaDeChile } from '@/lib/fecha';
import { exigirSesion } from '@/lib/guardias';
import { propiedadesDelPanel } from '@/lib/propiedades';
import { visitasPorPropiedad } from '@/lib/visitas';

export const dynamic = 'force-dynamic';

export default async function PanelPropiedadesPage() {
  const sesion = await exigirSesion();
  const [propiedades, visitas] = await Promise.all([propiedadesDelPanel({ incluirBajas: true }), visitasPorPropiedad()]);
  // La fecha de baja se formatea acá: si la armara el navegador dependería de
  // su zona horaria y el HTML del servidor no calzaría.
  const filas = propiedades.map((p) => ({ ...p, bajaTexto: p.bajaEn ? horaDeChile(p.bajaEn) : null }));
  return <PropiedadesPanel propiedades={filas} visitas={Object.fromEntries(visitas)} admin={esAdmin(sesion.rol)} />;
}
