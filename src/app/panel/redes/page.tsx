import { RedesPanel, type PropiedadRedes } from '@/components/RedesPanel';
import { exigirAdmin } from '@/lib/guardias';
import { configuracionMeta } from '@/lib/meta';
import { propiedadesDelPanel } from '@/lib/propiedades';
import { publicadasPorPropiedad } from '@/lib/redes';

export const dynamic = 'force-dynamic';

// Solo ADMIN. Publicar en redes sale del sistema hacia afuera y no se deshace:
// un post borrado ya lo vio quien lo vio. Va con el mismo permiso que Usuarios.
export default async function RedesPage() {
  await exigirAdmin();
  // Con las galerías completas: el caption y la selección de fotos se arman en
  // el navegador y necesitan todas las fotos, no solo la portada.
  const propiedades = await propiedadesDelPanel({ galeria: true });

  // Solo lo publicado: no tiene sentido preparar el texto de un borrador. La
  // descripción se vacía antes de mandarla al navegador porque el caption no la
  // lee y es el campo más pesado de la ficha.
  const paraRedes: PropiedadRedes[] = propiedades
    .filter((p) => p.estado === 'PUBLICADA' && !p.bajaEn)
    .map((p) => ({ ...p, descripcion: [] }));

  // El estado de la conexión se dice en la cara: un token vencido o ausente
  // tiene que verse acá y no descubrirse cuando una publicación no salga.
  const meta = configuracionMeta();

  // Lo ya publicado se trae de una sola consulta, no una por ficha.
  const publicadas = Object.fromEntries(await publicadasPorPropiedad());

  return <>
    <h1 className="panel__title">Redes sociales</h1>
    <p className={`redes__estado${meta.lista ? ' redes__estado--lista' : ''}`}>
      {meta.lista
        ? 'Meta configurado. Igual nada se publica solo: cada publicación se manda a mano.'
        : `Sin conexión a Meta, así que desde acá no se publica. ${meta.detalle}`}
    </p>
    <p className="panel__intro">
      El texto que acompañaría a cada propiedad en Instagram y Facebook, armado desde los datos de la ficha. Todavía no publica
      nada: esto es para revisar cómo queda y copiarlo. El tono «Del aviso» reusa el resumen original, que está escrito en la voz
      de la corredora que publicó el aviso.
    </p>
    <RedesPanel propiedades={paraRedes} metaListo={meta.lista} publicadas={publicadas} />
  </>;
}
