import { env } from 'cloudflare:workers';
import { describe, expect, it, vi } from 'vitest';
import { comoJson, pedir, sesionDePrueba } from './sesion';

// El rol BROKER: un corredor externo que promociona nuestras propiedades.
// Entra a fichas, proyectos, tareas y a las solicitudes que trajo su enlace,
// y a nada más. Acá se prueban las dos mitades: qué puede hacer en el panel y
// cómo su código ata una solicitud del sitio a su cuenta.

vi.mock('@/lib/db', () => ({
  obtenerDB: async () => env.DB,
  obtenerFotos: async () => env.FOTOS,
}));

// El correo sale a internet: lo que importa acá es a quién queda atribuida la
// solicitud, no el aviso.
vi.mock('@/lib/leads', async (original) => ({
  ...(await original<typeof import('@/lib/leads')>()),
  enviarLead: async () => ({ estado: 'sin-configurar' }) as const,
  enviarConfirmacion: async () => ({ estado: 'sin-configurar' }) as const,
}));

const { POST: contacto } = await import('../src/app/api/contacto/route');
const { POST: crearUsuario } = await import('../src/app/api/panel/usuarios/route');
const { POST: cambiarRol } = await import('../src/app/api/panel/usuarios/[id]/rol/route');
const { POST: crearPropiedad } = await import('../src/app/api/panel/propiedades/route');
const { POST: crearInteresado } = await import('../src/app/api/panel/crm/interesados/route');
const { DELETE: borrarSolicitud } = await import('../src/app/api/panel/solicitudes/[id]/route');
const { POST: crearTarea } = await import('../src/app/api/panel/tareas/route');
const { solicitudesRecientes, solicitudesSinResponder } = await import('@/lib/solicitudes');
const { asegurarCodigoBroker, brokerPorCodigo, generarCodigoBroker, normalizarCodigoBroker } = await import('@/lib/brokers');

const ruta = (id: string | number) => ({ params: Promise.resolve({ id: String(id) }) });

const formulario = (extra: Record<string, unknown> = {}) => ({
  variante: 'contacto',
  nombre: 'Camila Rojas',
  email: 'camila@example.com',
  mensaje: 'Quiero saber más de esta propiedad.',
  acepto: 'si',
  ...extra,
});

const enviar = (body: unknown, ip = '203.0.113.10') =>
  contacto(
    pedir('/api/contacto', null, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
      body: JSON.stringify(body),
    }),
  );

const solicitudes = async () =>
  (await env.DB.prepare('SELECT id, nombre, broker_id FROM solicitudes ORDER BY id').all<{ id: number; nombre: string; broker_id: number | null }>())
    .results;

describe('el código del broker', () => {
  it('es de ocho caracteres y se normaliza desde la URL', () => {
    const codigo = generarCodigoBroker();
    expect(codigo).toMatch(/^[A-Z2-9]{8}$/);
    expect(normalizarCodigoBroker(` ${codigo.toLowerCase()} `)).toBe(codigo);
    expect(normalizarCodigoBroker('corto')).toBe('');
    expect(normalizarCodigoBroker(null)).toBe('');
  });

  it('se asigna una vez y no cambia', async () => {
    const { usuarioId } = await sesionDePrueba({ rol: 'BROKER' });
    const primero = await asegurarCodigoBroker(usuarioId);
    expect(primero).toMatch(/^[A-Z2-9]{8}$/);
    expect(await asegurarCodigoBroker(usuarioId)).toBe(primero);
  });

  it('resuelve solo si es de un broker activo', async () => {
    const broker = await sesionDePrueba({ rol: 'BROKER', codigoBroker: 'ABCD2345' });
    expect(await brokerPorCodigo('abcd2345')).toBe(broker.usuarioId);
    expect(await brokerPorCodigo('ZZZZ9999')).toBeNull();

    const editor = await sesionDePrueba({ rol: 'EDITOR', codigoBroker: 'EDIT2345' });
    expect(await brokerPorCodigo('EDIT2345')).toBeNull();
    expect(editor.usuarioId).toBeGreaterThan(0);

    const inactivo = await sesionDePrueba({ rol: 'BROKER', codigoBroker: 'FUER2345', activo: false });
    expect(await brokerPorCodigo('FUER2345')).toBeNull();
    expect(inactivo.usuarioId).toBeGreaterThan(0);
  });
});

describe('la solicitud que trae un broker', () => {
  it('queda a su nombre', async () => {
    const { usuarioId } = await sesionDePrueba({ rol: 'BROKER', codigoBroker: 'ABCD2345' });
    expect((await enviar(formulario({ broker: 'abcd2345' }))).status).toBe(200);

    const [fila] = await solicitudes();
    expect(fila.broker_id).toBe(usuarioId);
  });

  it('con un código que no existe entra igual, sin dueño', async () => {
    expect((await enviar(formulario({ broker: 'ZZZZ9999' }))).status).toBe(200);
    const [fila] = await solicitudes();
    expect(fila.broker_id).toBeNull();
  });

  it('sin código entra sin dueño', async () => {
    expect((await enviar(formulario())).status).toBe(200);
    const [fila] = await solicitudes();
    expect(fila.broker_id).toBeNull();
  });
});

describe('qué solicitudes ve el broker', () => {
  it('solo las que trajo su enlace, y el contador también', async () => {
    const mio = await sesionDePrueba({ rol: 'BROKER', codigoBroker: 'ABCD2345' });
    const otro = await sesionDePrueba({ rol: 'BROKER', codigoBroker: 'WXYZ6789' });

    await enviar(formulario({ broker: 'ABCD2345' }), '203.0.113.11');
    await enviar(formulario({ nombre: 'Pedro Soto', email: 'pedro@example.com', broker: 'WXYZ6789' }), '203.0.113.12');
    await enviar(formulario({ nombre: 'Ana Díaz', email: 'ana@example.com' }), '203.0.113.13');

    const suyas = await solicitudesRecientes(200, mio.usuarioId);
    expect(suyas.map((s) => s.nombre)).toEqual(['Camila Rojas']);
    expect(suyas[0].brokerId).toBe(mio.usuarioId);

    expect((await solicitudesRecientes(200, otro.usuarioId)).map((s) => s.nombre)).toEqual(['Pedro Soto']);
    expect((await solicitudesRecientes()).length).toBe(3);

    expect(await solicitudesSinResponder(mio.usuarioId)).toBe(1);
    expect(await solicitudesSinResponder()).toBe(3);
  });
});

describe('qué puede hacer el broker en el panel', () => {
  it('no toca propiedades, CRM ni responde solicitudes: 403', async () => {
    const { cookie } = await sesionDePrueba({ rol: 'BROKER' });

    expect((await crearPropiedad(pedir('/api/panel/propiedades', cookie, comoJson({})))).status).toBe(403);
    expect((await crearInteresado(pedir('/api/panel/crm/interesados', cookie, comoJson({})))).status).toBe(403);
    expect(
      (await borrarSolicitud(pedir('/api/panel/solicitudes/1', cookie, { method: 'DELETE' }), ruta(1))).status,
    ).toBe(403);
  });

  it('sí crea tareas, que es parte de su trabajo', async () => {
    const { cookie } = await sesionDePrueba({ rol: 'BROKER' });
    const res = await crearTarea(pedir('/api/panel/tareas', cookie, comoJson({ titulo: 'Llamar al interesado del lunes' })));
    expect(res.status).toBe(201);
  });

  it('tampoco administra cuentas', async () => {
    const { cookie } = await sesionDePrueba({ rol: 'BROKER' });
    const res = await crearUsuario(pedir('/api/panel/usuarios', cookie, comoJson({ rut: '12.345.670-K', nombre: 'Otro', rol: 'EDITOR' })));
    expect(res.status).toBe(403);
  });
});

describe('crear y cambiar un broker desde el panel', () => {
  it('la cuenta nueva nace con su código', async () => {
    const { cookie } = await sesionDePrueba({ rol: 'ADMIN' });
    const res = await crearUsuario(
      pedir('/api/panel/usuarios', cookie, comoJson({ rut: '12.345.670-K', nombre: 'Marta Broker', rol: 'BROKER' })),
    );
    expect(res.status).toBe(201);
    const cuerpo = (await res.json()) as { id: number; codigo_broker: string };
    expect(cuerpo.codigo_broker).toMatch(/^[A-Z2-9]{8}$/);
    expect(await brokerPorCodigo(cuerpo.codigo_broker)).toBe(cuerpo.id);
  });

  it('pasar a broker una cuenta del equipo le asigna el código', async () => {
    const { cookie } = await sesionDePrueba({ rol: 'ADMIN' });
    const editor = await sesionDePrueba({ rol: 'EDITOR' });

    const res = await cambiarRol(
      pedir(`/api/panel/usuarios/${editor.usuarioId}/rol`, cookie, comoJson({ rol: 'BROKER' })),
      ruta(editor.usuarioId),
    );
    expect(res.status).toBe(200);

    const fila = await env.DB.prepare('SELECT rol, codigo_broker FROM usuarios WHERE id = ?')
      .bind(editor.usuarioId)
      .first<{ rol: string; codigo_broker: string | null }>();
    expect(fila!.rol).toBe('BROKER');
    expect(fila!.codigo_broker).toMatch(/^[A-Z2-9]{8}$/);
  });
});
