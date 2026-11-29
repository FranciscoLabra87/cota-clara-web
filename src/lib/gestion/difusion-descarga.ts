import { claveValida, detectarMime, extensionDe } from '@/lib/imagenes';
import type { FotoDifusion } from './difusion-modelo';

const MAX_PAQUETE_BYTES = 50 * 1024 * 1024;
const MAX_FOTOS_PAQUETE = 40;

export async function descargarFotosDifusion(fotos: FotoDifusion[], propiedadId: number) {
  if (!fotos.length) throw new Error('La propiedad todavía no tiene fotos.');
  if (fotos.length > MAX_FOTOS_PAQUETE) throw new Error('El paquete admite hasta 40 fotos. Puedes abrirlas por separado.');
  const { zipSync } = await import('fflate');
  const archivos: Record<string, Uint8Array> = {};
  let total = 0;

  // El navegador descarga las fotos del inventario, de a una, y guarda el ZIP
  // solo cuando todas están disponibles y caben en el límite del paquete.
  for (const [indice, foto] of fotos.entries()) {
    if (!claveValida(foto.clave)) throw new Error('Hay una foto con una clave incompatible.');
    const respuesta = await fetch('/fotos/' + foto.clave.split('/').map(encodeURIComponent).join('/'));
    if (!respuesta.ok || !respuesta.body) throw new Error(`No pudimos leer la foto ${indice + 1}.`);
    const lector = respuesta.body.getReader();
    const partes: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { done, value } = await lector.read();
      if (done) break;
      bytes += value.byteLength;
      if (total + bytes > MAX_PAQUETE_BYTES) {
        await lector.cancel();
        throw new Error('Las fotos superan 50 MB. Puedes abrirlas por separado.');
      }
      partes.push(value);
    }
    if (!bytes) throw new Error(`La foto ${indice + 1} está vacía.`);
    const archivo = new Uint8Array(bytes);
    let inicio = 0;
    for (const parte of partes) {
      archivo.set(parte, inicio);
      inicio += parte.byteLength;
    }
    const mime = detectarMime(archivo);
    if (!mime) throw new Error('Hay una foto en un formato incompatible con el paquete.');
    const extension = extensionDe(mime);
    archivos[`foto-${String(indice + 1).padStart(2, '0')}.${extension}`] = archivo;
    total += bytes;
  }

  const blob = new Blob([new Uint8Array(zipSync(archivos, { level: 0 }))], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `cota-clara-propiedad-${propiedadId}.zip`;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
