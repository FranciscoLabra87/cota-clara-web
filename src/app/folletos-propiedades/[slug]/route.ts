import { obtenerFotos } from '@/lib/db';
import { folletoPublicadoPorSlug } from '@/lib/propiedades';

export const dynamic = 'force-dynamic';

type Contexto = { params: Promise<{ slug: string }> };

function responder(slug: string, objeto: R2Object | null, cuerpo: BodyInit | null) {
  if (!objeto) return new Response('No encontrado', { status: 404 });

  const cabeceras = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Length': String(objeto.size),
    'Content-Disposition': `attachment; filename="folleto-${slug}.pdf"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  return new Response(cuerpo, { headers: cabeceras });
}

async function descargar(slug: string, soloCabeceras: boolean) {
  const clave = await folletoPublicadoPorSlug(slug);
  if (!clave) return responder(slug, null, null);

  const bucket = await obtenerFotos();
  if (soloCabeceras) return responder(slug, await bucket.head(clave), null);

  const objeto = await bucket.get(clave);
  return responder(slug, objeto, objeto?.body ?? null);
}

export async function GET(_request: Request, { params }: Contexto) {
  return descargar((await params).slug, false);
}

export async function HEAD(_request: Request, { params }: Contexto) {
  return descargar((await params).slug, true);
}
