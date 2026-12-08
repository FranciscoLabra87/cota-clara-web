import { horaDeChile } from '@/lib/fecha';
import type { Tarea } from '@/lib/tareas';
import type { Actividad, Interesado } from './modelo';

export type InteresadoFila = Omit<Interesado, 'creadoEn'> & { llego: string };
export type ActividadFila = Omit<Actividad, 'fecha'> & { cuando: string };
export type TareaCrm = { id: number; titulo: string; interesadoId: number; responsableNombre: string | null; venceTexto: string | null };
export type HistorialFicha = { actividades: ActividadFila[]; tareas: TareaCrm[] };

export function filaInteresado({ creadoEn, ...datos }: Interesado): InteresadoFila {
  return { ...datos, llego: horaDeChile(creadoEn) };
}

export function filaActividad({ fecha, ...datos }: Actividad): ActividadFila {
  return { ...datos, cuando: horaDeChile(fecha) };
}

export function tareasAbiertasDeInteresados(tareas: Tarea[]): TareaCrm[] {
  return tareas.flatMap(({ id, titulo, estado, interesadoId, responsableNombre, venceEn }) => {
    if (estado === 'hecha' || interesadoId === null) return [];
    return [{ id, titulo, interesadoId, responsableNombre, venceTexto: venceEn ? venceEn.split('-').reverse().join('-') : null }];
  });
}
