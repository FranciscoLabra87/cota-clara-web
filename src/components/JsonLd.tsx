import { jsonLd } from '@/lib/json-ld';

/** Un bloque de datos estructurados. Siempre por jsonLd: los textos pueden venir de la base. */
export function JsonLd({ datos }: { datos: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(datos) }} />;
}
