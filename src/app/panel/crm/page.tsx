import { CrmAlta } from '@/features/crm/componentes/CrmAlta';
import { CrmInteresados } from '@/features/crm/componentes/CrmInteresados';
import { CrmNavegacion } from '@/features/crm/componentes/CrmNavegacion';
import { filaInteresado } from '@/features/crm/filas';
import { esAdmin } from '@/lib/auth';
import { interesadosDe } from '@/features/crm/servidor';
import { exigirEquipo } from '@/lib/guardias';
import { propiedadesParaCrm } from '@/lib/propiedades';

export const dynamic = 'force-dynamic';

export default async function CrmPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sesion = await exigirEquipo();
  const [interesados, propiedades, parametros] = await Promise.all([interesadosDe(), propiedadesParaCrm(), searchParams]);

  return (
    <>
      <header className="crm-interesados__encabezado">
        <div>
          <h1 className="panel__title">CRM</h1>
          <p className="panel__intro">Consulta los interesados y el seguimiento del equipo.</p>
        </div>
        <CrmAlta propiedades={propiedades.filter((p) => !p.baja)} />
      </header>
      <CrmNavegacion actual="interesados" />
      <CrmInteresados
        interesados={interesados.map(filaInteresado)}
        propiedades={propiedades}
        parametrosIniciales={parametros}
        usuarioId={sesion.usuario_id}
        esAdmin={esAdmin(sesion.rol)}
      />
    </>
  );
}
