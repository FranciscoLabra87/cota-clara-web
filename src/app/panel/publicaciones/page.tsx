import type { Metadata } from 'next';
import Link from 'next/link';
import { obtenerDB } from '@/lib/db';
import { formatNumero } from '@/lib/format';
import { modulosGestion } from '@/lib/gestion/acceso';
import { exigirSesion } from '@/lib/guardias';
import estilos from '../centro.module.css';

export const metadata: Metadata = { title: 'Publicaciones' };

export default async function PublicacionesPage() {
  await exigirSesion();
  const { difusion, meta } = await modulosGestion();
  const ensayos = meta ? await contarEnsayosProgramados().catch(() => null) : null;

  return (
    <div className={estilos.centro}>
      <header>
        <h1 className="panel__title">Publicaciones</h1>
        <p className={estilos.intro}>Elige dónde quieres publicar o preparar contenido.</p>
      </header>

      <section className={estilos.sitio} aria-labelledby="publicaciones-sitio">
        <div>
          <h2 id="publicaciones-sitio">Sitio de Cota Clara</h2>
          <p>Las fichas publicadas en el inventario aparecen en el sitio de este entorno.</p>
        </div>
        <Link className="button button--dark" href="/panel/propiedades">Gestionar fichas</Link>
      </section>

      <section aria-labelledby="publicaciones-canales">
        <h2 className={estilos.subtitulo} id="publicaciones-canales">Canales externos</h2>
        <p className={estilos.nota}>Los flujos de ensayo se realizan en el panel. La publicación automática requiere conectar las cuentas externas.</p>
        <div className={estilos.canales}>
          <Canal
            titulo="Portales inmobiliarios"
            descripcion="Revisa las fichas para Publica Propiedades, ChilePropiedades y Mercado Libre / Portal Inmobiliario. Puedes registrar avisos manuales de Marketplace."
            habilitado={difusion}
            href="/panel/difusion"
            accion="Abrir difusión"
          />
          <Canal
            titulo="Facebook e Instagram"
            descripcion="Prepara borradores con las fotos del inventario y organiza los ensayos en el calendario editorial."
            habilitado={meta}
            href="/panel/meta"
            accion="Abrir calendario y borradores"
            detalle={meta ? `Destinos de ensayo programados · ${ensayos === null ? 'N/D' : formatNumero(ensayos)}` : undefined}
          />
        </div>
      </section>
    </div>
  );
}

function Canal({
  titulo, descripcion, habilitado, href, accion, detalle,
}: {
  titulo: string;
  descripcion: string;
  habilitado: boolean;
  href: string;
  accion: string;
  detalle?: string;
}) {
  return (
    <article className={estilos.canal}>
      <div className={estilos.canalEncabezado}>
        <h3>{titulo}</h3>
        <span className={habilitado ? estilos.ensayo : estilos.pendiente}>
          {habilitado ? 'Modo de ensayo' : 'Pendiente de habilitación'}
        </span>
      </div>
      <p>{descripcion}</p>
      {detalle ? <p className={estilos.detalle}>{detalle}</p> : null}
      {habilitado ? (
        <Link className={`button button--outline ${estilos.accionCanal}`} href={href}>{accion}</Link>
      ) : (
        <p className={estilos.detalle}>Este módulo está deshabilitado en el entorno actual.</p>
      )}
    </article>
  );
}

async function contarEnsayosProgramados() {
  const db = await obtenerDB();
  return db.prepare("SELECT COUNT(*) AS total FROM gestion_meta_destinos WHERE estado = 'PROGRAMADA'").first<number>('total');
}
