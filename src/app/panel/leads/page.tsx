import { AgendaLeads, type LeadFila } from '@/components/AgendaLeads';
import { tituloPropiedad } from '@/data/properties';
import { listarLeads, responsablesAgenda } from '@/lib/agenda-leads';
import { leadAbierto } from '@/lib/agenda-leads-estados';
import { exigirEquipo } from '@/lib/guardias';
import { propiedadesDelPanel } from '@/lib/propiedades';
import { diaDeChile } from '@/lib/visitas';

export const dynamic = 'force-dynamic';

/** AAAA-MM-DD → DD-MM-AAAA, como se escribe acá. */
const fechaCorta = (iso: string) => iso.split('-').reverse().join('-');

export default async function AgendaLeadsPage() {
  const sesion = await exigirEquipo();
  const [leads, usuarios, propiedades] = await Promise.all([listarLeads(), responsablesAgenda(), propiedadesDelPanel()]);

  // Hoy y atrasado se deciden acá, con el día de Chile, para que no dependan
  // de la zona horaria del computador de quien mira.
  const hoy = diaDeChile();
  const filas: LeadFila[] = leads.map((l) => ({
    ...l,
    atrasado: leadAbierto(l.estado) && !!l.proximo && l.proximo < hoy,
    paraHoy: leadAbierto(l.estado) && l.proximo === hoy,
    proximoTexto: l.proximo ? fechaCorta(l.proximo) : null,
  }));

  return (
    <AgendaLeads
      leads={filas}
      usuarios={usuarios}
      propiedades={propiedades.map((p) => ({ id: p.id, nombre: tituloPropiedad(p) }))}
      usuarioId={sesion.usuario_id}
    />
  );
}
