import Link from 'next/link';
import { AsignarFormulario, SincronizarMarketing } from '@/components/MarketingControles';
import { nombreEtapa } from '@/lib/crm-etapas';
import { horaDeChile } from '@/lib/fecha';
import { formatNumero } from '@/lib/format';
import { exigirEquipo } from '@/lib/guardias';
import { datosMarketing, type FichaEnlazada } from '@/lib/marketing';
import { activo, formatGasto, type Nivel } from '@/lib/marketing-diagnostico';

export const dynamic = 'force-dynamic';

const NIVEL: Record<Nivel, string> = { alerta: 'Alerta', aviso: 'Revisar', pendiente: 'Pendiente', ok: 'Bien' };

const ESTADO_ANUNCIO: Record<string, string> = {
  ACTIVE: 'Activo',
  PAUSED: 'Pausado',
  CAMPAIGN_PAUSED: 'Campaña pausada',
  ADSET_PAUSED: 'Conjunto pausado',
  ARCHIVED: 'Archivado',
  DELETED: 'Eliminado',
  IN_PROCESS: 'En revisión',
  PENDING_REVIEW: 'En revisión',
  DISAPPROVED: 'Rechazado',
  WITH_ISSUES: 'Con problemas',
};

const BOTON: Record<string, string> = {
  CALL_NOW: 'Llamar',
  SIGN_UP: 'Registrarte',
  LEARN_MORE: 'Más información',
  APPLY_NOW: 'Enviar solicitud',
  GET_QUOTE: 'Pedir cotización',
  CONTACT_US: 'Contactarnos',
  MESSAGE_PAGE: 'Enviar mensaje',
  WHATSAPP_MESSAGE: 'WhatsApp',
  SEND_MESSAGE: 'Enviar mensaje',
  BOOK_TRAVEL: 'Reservar',
  SUBSCRIBE: 'Suscribirte',
};

const ESTADO_FICHA = { PUBLICADA: 'Publicada', BORRADOR: 'En borrador', BAJA: 'Dada de baja', NO_EXISTE: 'No existe' } as const;

const RED: Record<string, string> = { ig: 'Instagram', fb: 'Facebook', instagram: 'Instagram', facebook: 'Facebook' };

function Ficha({ ficha }: { ficha: FichaEnlazada | null }) {
  if (!ficha) return <span className="panel__dato--suave">—</span>;
  return (
    <>
      {ficha.id ? <Link href={`/panel/propiedades/${ficha.id}/seguimiento`}>{ficha.titulo}</Link> : ficha.titulo}
      <span className={`panel__etiqueta${ficha.estado === 'PUBLICADA' ? '' : ' panel__etiqueta--alerta'}`}>{ESTADO_FICHA[ficha.estado]}</span>
    </>
  );
}

const wa = (telefono: string) => {
  const digitos = telefono.replace(/\D/g, '');
  return digitos.length >= 8 ? `https://wa.me/${digitos.length === 9 ? `56${digitos}` : digitos}` : null;
};

export default async function MarketingPage() {
  await exigirEquipo();
  const d = await datosMarketing();
  const t = d.totales;
  const costoContacto = t.contactosAnuncios > 0 ? t.gasto / t.contactosAnuncios : null;
  const maxNuevos = Math.max(1, ...d.redes.map((r) => r.nuevosInstagram ?? 0));

  return (
    <div className="marketing">
      <div className="marketing__cabecera">
        <div>
          <h1 className="panel__title">Marketing</h1>
          <p className="panel__intro">
            Qué pasa con los anuncios, los formularios y las páginas de campaña, y qué hay que corregir. Solo lee: no activa, pausa ni
            gasta nada en Meta.
          </p>
        </div>
        <div className="marketing__estado">
          <p className="panel__dato panel__dato--suave">
            {d.sincronizacion?.ultimaEn ? `Última sincronización: ${horaDeChile(d.sincronizacion.ultimaEn)}` : 'Meta sin sincronizar'}
          </p>
          <SincronizarMarketing disponible={d.configurada} />
        </div>
      </div>

      <section className="marketing__seccion" aria-labelledby="mk-numeros">
        <h2 className="panel__subtitulo" id="mk-numeros">
          Números
        </h2>
        <div className="marketing__numeros">
          <div className="marketing__numero">
            <p className="marketing__numero-titulo">Gasto en Meta</p>
            <p className="marketing__numero-valor">{d.anuncios.length ? formatGasto(t.gasto, t.moneda) : '—'}</p>
            <p className="marketing__numero-nota">Acumulado de todos los anuncios</p>
          </div>
          <div className="marketing__numero">
            <p className="marketing__numero-titulo">Costo por contacto</p>
            <p className="marketing__numero-valor">{costoContacto !== null ? formatGasto(costoContacto, t.moneda) : '—'}</p>
            <p className="marketing__numero-nota">{formatNumero(t.contactosAnuncios)} formularios enviados según Meta</p>
          </div>
          <div className="marketing__numero">
            <p className="marketing__numero-titulo">Contactos de Meta</p>
            <p className="marketing__numero-valor">{formatNumero(t.contactosMeta30)}</p>
            <p className="marketing__numero-nota">Últimos 30 días</p>
          </div>
          <div className="marketing__numero">
            <p className="marketing__numero-titulo">Solicitudes del sitio</p>
            <p className="marketing__numero-valor">{formatNumero(t.solicitudesWeb30)}</p>
            <p className="marketing__numero-nota">Últimos 30 días</p>
          </div>
          <div className={`marketing__numero${t.sinContacto ? ' marketing__numero--alerta' : ''}`}>
            <p className="marketing__numero-titulo">Esperando respuesta</p>
            <p className="marketing__numero-valor">{formatNumero(t.sinContacto)}</p>
            <p className="marketing__numero-nota">Más de 24 horas sin contacto</p>
          </div>
          <div className="marketing__numero">
            <p className="marketing__numero-titulo">Seguidores</p>
            <p className="marketing__numero-valor">
              {t.seguidoresInstagram !== null ? formatNumero(t.seguidoresInstagram) : '—'} IG ·{' '}
              {t.seguidoresFacebook !== null ? formatNumero(t.seguidoresFacebook) : '—'} FB
            </p>
            <p className="marketing__numero-nota">
              {t.seguidosInstagram !== null ? `Instagram sigue a ${formatNumero(t.seguidosInstagram)} cuentas` : 'Se cuentan desde la primera sincronización'}
            </p>
          </div>
        </div>
      </section>

      <section className="marketing__seccion" aria-labelledby="mk-diagnostico">
        <h2 className="panel__subtitulo" id="mk-diagnostico">
          Diagnóstico
        </h2>
        <ul className="marketing__hallazgos">
          {d.hallazgos.map((h, i) => (
            <li key={i} className={`marketing__hallazgo marketing__hallazgo--${h.nivel}`}>
              <span className="marketing__nivel">{NIVEL[h.nivel]}</span>
              <div>
                <p className="marketing__hallazgo-titulo">{h.titulo}</p>
                <p className="marketing__hallazgo-detalle">{h.detalle}</p>
                {h.enlace ? (
                  <Link className="panel__accion" href={h.enlace.href}>
                    {h.enlace.texto}
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="marketing__seccion" aria-labelledby="mk-anuncios">
        <h2 className="panel__subtitulo" id="mk-anuncios">
          Anuncios
        </h2>
        {d.anuncios.length === 0 ? (
          <p className="panel__intro">{d.configurada ? 'Meta no devolvió anuncios todavía.' : 'Aparecen al conectar Meta.'}</p>
        ) : (
          <div className="panel__tabla-envoltorio">
            <table className="panel__tabla">
              <thead>
                <tr>
                  <th scope="col">Anuncio</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Gasto</th>
                  <th scope="col">Alcance</th>
                  <th scope="col">Clics</th>
                  <th scope="col">Resultados</th>
                  <th scope="col">Costo por contacto</th>
                  <th scope="col">Destino</th>
                </tr>
              </thead>
              <tbody>
                {d.anuncios.map((a) => (
                  <tr key={a.id} className={activo(a.estado) ? undefined : 'panel__fila--inactiva'}>
                    <td>
                      {a.nombre}
                      <span className="panel__dato panel__dato--suave">
                        {a.campanaNombre}
                        {a.llamadaAccion ? ` · botón «${BOTON[a.llamadaAccion] ?? a.llamadaAccion}»` : ''}
                      </span>
                    </td>
                    <td>{ESTADO_ANUNCIO[a.estado] ?? a.estado}</td>
                    <td>{formatGasto(a.gasto, a.moneda)}</td>
                    <td>{formatNumero(a.alcance)}</td>
                    <td>{formatNumero(a.clicsEnlace)}</td>
                    <td>
                      {[
                        a.contactos ? `${formatNumero(a.contactos)} ${a.contactos === 1 ? 'formulario' : 'formularios'}` : '',
                        a.llamadas ? `${formatNumero(a.llamadas)} ${a.llamadas === 1 ? 'llamada' : 'llamadas'}` : '',
                        a.conversaciones ? `${formatNumero(a.conversaciones)} ${a.conversaciones === 1 ? 'mensaje' : 'mensajes'}` : '',
                      ]
                        .filter(Boolean)
                        .join(' · ') || <span className="panel__dato--suave">Ninguno medido</span>}
                    </td>
                    <td>{a.contactos > 0 ? formatGasto(a.gasto / a.contactos, a.moneda) : '—'}</td>
                    <td>
                      {a.formularioNombre !== null ? <span className="panel__dato">Formulario «{a.formularioNombre || 'sin nombre'}»</span> : null}
                      <Ficha ficha={a.fichaEnlazada} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="marketing__seccion" aria-labelledby="mk-formularios">
        <h2 className="panel__subtitulo" id="mk-formularios">
          Formularios
        </h2>
        <p className="panel__intro">
          Cada formulario de Meta tiene que tener su ficha: así sus contactos entran solos al CRM como tarjeta Nuevo, con sus respuestas en
          una nota.
        </p>
        {d.formularios.length === 0 ? (
          <p className="panel__intro">{d.configurada ? 'Meta no devolvió formularios todavía.' : 'Aparecen al conectar Meta.'}</p>
        ) : (
          <div className="panel__tabla-envoltorio">
            <table className="panel__tabla">
              <thead>
                <tr>
                  <th scope="col">Formulario</th>
                  <th scope="col">Preguntas</th>
                  <th scope="col">Contactos</th>
                  <th scope="col">Último</th>
                  <th scope="col">Ficha del CRM</th>
                </tr>
              </thead>
              <tbody>
                {d.formularios.map((f) => (
                  <tr key={f.id} className={f.estado === 'ACTIVE' ? undefined : 'panel__fila--inactiva'}>
                    <td>
                      {f.nombre}
                      <span className="panel__dato panel__dato--suave">{f.estado === 'ACTIVE' ? 'Activo' : f.estado || 'Sin estado'}</span>
                      {f.introduccion ? <span className="panel__dato panel__dato--suave">«{f.introduccion}»</span> : null}
                    </td>
                    <td className="panel__celda-texto">{f.preguntas.map((p) => p.etiqueta || p.clave).join(' · ') || '—'}</td>
                    <td>
                      {formatNumero(f.guardados)}
                      <span className="panel__dato panel__dato--suave">{formatNumero(f.ultimos30)} en 30 días</span>
                      {f.sinCrm ? <span className="panel__etiqueta panel__etiqueta--alerta panel__etiqueta--sola">{f.sinCrm} fuera del CRM</span> : null}
                    </td>
                    <td>{f.ultimoEn ? horaDeChile(f.ultimoEn) : '—'}</td>
                    <td>
                      <AsignarFormulario formularioId={f.id} propiedadId={f.propiedadId} opciones={d.opcionesFicha} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {d.contactos.length ? (
        <section className="marketing__seccion" aria-labelledby="mk-contactos">
          <h2 className="panel__subtitulo" id="mk-contactos">
            Últimos contactos de Meta
          </h2>
          <div className="panel__tabla-envoltorio">
            <table className="panel__tabla">
              <thead>
                <tr>
                  <th scope="col">Cuándo</th>
                  <th scope="col">Persona</th>
                  <th scope="col">Formulario</th>
                  <th scope="col">CRM</th>
                </tr>
              </thead>
              <tbody>
                {d.contactos.map((c) => {
                  const whatsapp = wa(c.telefono);
                  return (
                    <tr key={c.id}>
                      <td>
                        {horaDeChile(c.creadoEn)}
                        {RED[c.plataforma] ? <span className="panel__dato panel__dato--suave">{RED[c.plataforma]}</span> : null}
                      </td>
                      <td>
                        {c.nombre}
                        {c.telefono ? (
                          <span className="panel__dato">
                            {whatsapp ? (
                              <a href={whatsapp} target="_blank" rel="noopener noreferrer">
                                {c.telefono}
                              </a>
                            ) : (
                              c.telefono
                            )}
                          </span>
                        ) : null}
                        {c.email ? <span className="panel__dato panel__dato--suave">{c.email}</span> : null}
                      </td>
                      <td>
                        {c.formularioNombre || '—'}
                        {c.anuncioNombre ? <span className="panel__dato panel__dato--suave">{c.anuncioNombre}</span> : null}
                      </td>
                      <td>
                        {c.interesadoId && c.propiedadId ? (
                          <>
                            <Link href={`/panel/propiedades/${c.propiedadId}/seguimiento`}>{nombreEtapa(c.etapa ?? 'nuevo')}</Link>
                            {c.contactado ? null : <span className="panel__etiqueta panel__etiqueta--alerta">Sin contacto</span>}
                          </>
                        ) : (
                          <span className="panel__etiqueta panel__etiqueta--alerta panel__etiqueta--sola">Fuera del CRM</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      <section className="marketing__seccion" aria-labelledby="mk-paginas">
        <h2 className="panel__subtitulo" id="mk-paginas">
          Páginas de campaña
        </h2>
        <p className="panel__intro">Los proyectos, las fichas a las que mandan los anuncios y las asignadas a un formulario.</p>
        <div className="panel__tabla-envoltorio">
          <table className="panel__tabla">
            <thead>
              <tr>
                <th scope="col">Ficha</th>
                <th scope="col">Anuncios activos</th>
                <th scope="col">Visitas web</th>
                <th scope="col">Solicitudes web</th>
                <th scope="col">Contactos de Meta</th>
                <th scope="col">Interesados vivos</th>
              </tr>
            </thead>
            <tbody>
              {d.paginas.map((p) => (
                <tr key={p.id} className={p.estado === 'PUBLICADA' ? undefined : 'panel__fila--inactiva'}>
                  <td>
                    <Ficha ficha={{ id: p.id, titulo: p.titulo, slug: p.slug, estado: p.estado }} />
                    {p.estado === 'PUBLICADA' ? (
                      <a className="panel__dato panel__dato--enlace" href={`/propiedades/${p.slug}`} target="_blank" rel="noopener noreferrer">
                        Ver en el sitio
                      </a>
                    ) : null}
                  </td>
                  <td>{formatNumero(p.anunciosActivos)}</td>
                  <td>
                    {formatNumero(p.visitas30)}
                    <span className="panel__dato panel__dato--suave">{formatNumero(p.visitas7)} en 7 días</span>
                  </td>
                  <td>{formatNumero(p.solicitudes30)}</td>
                  <td>{formatNumero(p.contactosMeta)}</td>
                  <td>{formatNumero(p.interesadosActivos)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="marketing__seccion" aria-labelledby="mk-origen">
        <h2 className="panel__subtitulo" id="mk-origen">
          De dónde llegan las solicitudes del sitio
        </h2>
        <p className="panel__intro">
          Últimos 30 días. Para que un anuncio aparezca con su nombre, su enlace al sitio tiene que llevar{' '}
          <code>?utm_source=meta&amp;utm_medium=paid&amp;utm_campaign=nombre</code>.
        </p>
        {d.origenes.length === 0 ? (
          <p className="panel__intro">No hubo solicitudes en los últimos 30 días.</p>
        ) : (
          <ul className="marketing__origenes">
            {d.origenes.map((o) => (
              <li key={`${o.fuente}|${o.campana}`}>
                <strong>{formatNumero(o.solicitudes)}</strong> · {o.fuente}
                {o.campana ? ` · campaña «${o.campana}»` : ''}
                {o.fuente === 'Sin dato' ? ' (llegaron antes de que se anotara el origen)' : ''}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="marketing__seccion" aria-labelledby="mk-redes">
        <h2 className="panel__subtitulo" id="mk-redes">
          Seguidores nuevos en Instagram por día
        </h2>
        {d.redes.some((r) => r.nuevosInstagram !== null) ? (
          <ol className="marketing__serie">
            {d.redes
              .filter((r) => r.nuevosInstagram !== null)
              .map((r) => (
                <li key={r.dia} className="marketing__serie-dia">
                  <span className="marketing__serie-fecha">{r.dia.slice(5).split('-').reverse().join('/')}</span>
                  <span className="marketing__serie-barra" style={{ width: `${((r.nuevosInstagram ?? 0) / maxNuevos) * 100}%` }} />
                  <span className="marketing__serie-valor">{formatNumero(r.nuevosInstagram ?? 0)}</span>
                </li>
              ))}
          </ol>
        ) : (
          <p className="panel__intro">Aparecen al conectar Meta: Instagram entrega los últimos 30 días.</p>
        )}
      </section>

      {d.configurada ? null : (
        <section className="marketing__seccion marketing__conectar" aria-labelledby="mk-conectar">
          <h2 className="panel__subtitulo" id="mk-conectar">
            Cómo conectar Meta, sin costo
          </h2>
          <ol className="marketing__pasos">
            <li>
              En <strong>developers.facebook.com</strong>, crea una app de tipo «Empresa» con el portafolio de Cota Clara. Queda en modo
              desarrollo: no hace falta publicarla ni pasar revisión para leer las cuentas propias.
            </li>
            <li>
              En la configuración del negocio de Meta, en <strong>Usuarios del sistema</strong>, crea uno con rol de administrador y asígnale la
              página de Cota Clara, la cuenta de Instagram y la cuenta publicitaria. Basta con ver el rendimiento: no necesita permisos para
              administrar campañas.
            </li>
            <li>
              Genera su token para esa app con los permisos <code>leads_retrieval</code>, <code>pages_show_list</code>,{' '}
              <code>pages_read_engagement</code>, <code>pages_manage_metadata</code>, <code>ads_read</code>, <code>business_management</code>,{' '}
              <code>instagram_basic</code> e <code>instagram_manage_insights</code>, sin vencimiento.
            </li>
            <li>
              Si en la configuración del negocio está activo el <strong>administrador de acceso a clientes potenciales</strong>, dale acceso a ese
              usuario del sistema.
            </li>
            <li>
              En la carpeta del sitio, corre <code>npx wrangler secret put META_TOKEN</code> y pega el token. Desde ese momento se sincroniza cada
              15 minutos.
            </li>
          </ol>
        </section>
      )}
    </div>
  );
}
