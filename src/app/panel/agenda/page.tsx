import { AgendaPanel } from '@/features/agenda/componentes/AgendaPanel';
import { listarEventos } from '@/features/agenda/servidor';
import { exigirEquipo } from '@/lib/guardias';
import { diaDeChile } from '@/lib/visitas';

export const dynamic = 'force-dynamic';

export default async function AgendaPage() {
  await exigirEquipo();
  return <AgendaPanel eventos={await listarEventos()} hoy={diaDeChile()} />;
}
