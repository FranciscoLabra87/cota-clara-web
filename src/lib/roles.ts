import type { Rol } from './sesion';

// Los roles y cómo se llaman en pantalla. Sin imports de Next ni de la base,
// porque lo usan igual el panel (servidor), los endpoints y los componentes
// que corren en el navegador.

export const ROLES = ['ADMIN', 'EDITOR', 'BROKER'] as const;

export const esRol = (valor: unknown): valor is Rol => typeof valor === 'string' && (ROLES as readonly string[]).includes(valor);

const NOMBRES: Record<Rol, string> = {
  ADMIN: 'Administrador',
  EDITOR: 'Editor',
  BROKER: 'Broker externo',
};

const DESCRIPCIONES: Record<Rol, string> = {
  ADMIN: 'Administrador · además gestiona usuarios y publica en redes',
  EDITOR: 'Editor · carga y edita propiedades',
  BROKER: 'Broker externo · fichas, proyectos, tareas y las solicitudes de su enlace',
};

export const nombreRol = (rol: string) => NOMBRES[rol as Rol] ?? rol;

export const descripcionRol = (rol: Rol) => DESCRIPCIONES[rol];
