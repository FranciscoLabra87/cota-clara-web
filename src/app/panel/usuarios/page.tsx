import { UsuariosPanel, type UsuarioFila } from '@/components/UsuariosPanel';
import { formatearRut, obtenerDB } from '@/lib/auth';
import { horaDeChile } from '@/lib/fecha';
import { exigirAdmin } from '@/lib/guardias';

export const dynamic = 'force-dynamic';

type FilaCruda = Omit<UsuarioFila, 'rut' | 'ultimoIngreso'> & { rut_norm: string; ultimo_login: string | null };

export default async function UsuariosPage() {
  const sesion = await exigirAdmin();
  const db = await obtenerDB();

  const { results } = await db
    .prepare(
      `SELECT id, rut_norm, nombre, email, rol, activo, password_temporal, ultimo_login
       FROM usuarios ORDER BY activo DESC, nombre`,
    )
    .all<FilaCruda>();

  const usuarios: UsuarioFila[] = results.map(({ rut_norm, ultimo_login, ...resto }) => ({
    ...resto,
    rut: formatearRut(rut_norm),
    ultimoIngreso: ultimo_login ? horaDeChile(ultimo_login) : null,
  }));

  return <UsuariosPanel usuarios={usuarios} yoId={sesion.usuario_id} />;
}
