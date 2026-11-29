import { redirect } from 'next/navigation';

// Las fichas comercial y técnico-legal se abren desde cada propiedad en
// /panel/propiedades: tener un listado aparte repetía el mismo inventario.
// La ruta se conserva solo para que no fallen los marcadores guardados.
export default function FichasPage() {
  redirect('/panel/propiedades');
}
