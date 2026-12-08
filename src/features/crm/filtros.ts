import { normalizarBusqueda } from '@/lib/texto';
import type { InteresadoFila } from './filas';
import { CANALES, ETAPAS, nombreCanal, PLAZOS, RENTAS, SEMAFOROS } from './modelo';

const CANALES_CRM = [...CANALES, { value: 'web', label: nombreCanal('web') }];
const AUTORIZACIONES = [
  { value: 'si', label: 'Con autorización' },
  { value: 'no', label: 'Sin autorización' },
];

const FILTROS_CRM = [
  { clave: 'etapa', etiqueta: 'Estado', todos: 'Todos los estados', opciones: ETAPAS },
  { clave: 'semaforo', etiqueta: 'Colaboración', todos: 'Todos los niveles', opciones: SEMAFOROS },
  { clave: 'plazo', etiqueta: 'Plazo de búsqueda', todos: 'Todos los plazos', opciones: PLAZOS },
  { clave: 'canal', etiqueta: 'Canal de llegada', todos: 'Todos los canales', opciones: CANALES_CRM },
  { clave: 'renta', etiqueta: 'Cumplimiento de renta', todos: 'Todas las evaluaciones', opciones: RENTAS },
  { clave: 'campanas', etiqueta: 'Permiso para campañas', todos: 'Todos los permisos', opciones: AUTORIZACIONES },
] as const;

export type ClaveFiltro = (typeof FILTROS_CRM)[number]['clave'] | 'propiedad';
export type PropiedadCrm = { id: number; titulo: string; baja: boolean };

const digitos = (telefono: string) => telefono.replace(/\D/g, '').replace(/^00/, '');
const sinPrefijoChile = (numero: string) => /^56\d{9}$/.test(numero) ? numero.slice(2) : numero;

function valorFiltro(i: InteresadoFila, clave: ClaveFiltro) {
  if (clave === 'propiedad') return String(i.propiedadId);
  if (clave === 'campanas') return i.aceptaMarketing ? 'si' : 'no';
  return i[clave];
}

function coincideBusqueda(i: InteresadoFila, consulta: string, propiedad?: PropiedadCrm) {
  if (!consulta) return true;
  const numero = /^[+\d\s().-]+$/.test(consulta) ? digitos(consulta) : '';
  const telefono = digitos(i.telefono);
  if (numero && (telefono.includes(numero) || sinPrefijoChile(telefono).includes(sinPrefijoChile(numero)))) return true;
  const campos = normalizarBusqueda([i.nombre, i.telefono, i.email, i.sector, i.perfilProfesional, propiedad?.titulo].join(' '));
  return consulta.split(/\s+/).every((parte) => campos.includes(parte));
}

export function opcionesDeFiltros(
  interesados: InteresadoFila[],
  propiedades: PropiedadCrm[],
  parametro: (clave: ClaveFiltro) => string | null | undefined,
) {
  const propiedadesConLeads = new Set(interesados.map((i) => i.propiedadId));
  const opcionesPropiedad = propiedades
    .filter((p) => !p.baja || propiedadesConLeads.has(p.id))
    .map((p) => ({ value: String(p.id), label: p.baja ? `${p.titulo} · Dada de baja` : p.titulo }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es-CL'));
  return [
    { clave: 'propiedad', etiqueta: 'Propiedad de origen', todos: 'Todas las propiedades', opciones: opcionesPropiedad } as const,
    ...FILTROS_CRM,
  ].map((filtro) => ({
    ...filtro,
    seleccion: filtro.opciones.find((opcion) => opcion.value === parametro(filtro.clave)),
  }));
}

export function filtrarInteresados(
  interesados: InteresadoFila[],
  propiedadesPorId: ReadonlyMap<number, PropiedadCrm>,
  { activos, busqueda, orden }: { activos: { clave: ClaveFiltro; value: string }[]; busqueda: string; orden: '' | 'nombre' },
) {
  const filtrados = interesados.filter((i) =>
    activos.every(({ clave, value }) => valorFiltro(i, clave) === value)
    && coincideBusqueda(i, busqueda, propiedadesPorId.get(i.propiedadId)),
  );
  if (orden === 'nombre') filtrados.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es-CL', { sensitivity: 'base' }));
  return filtrados;
}
