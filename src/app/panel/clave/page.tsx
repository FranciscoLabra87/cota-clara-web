import { CambiarClaveForm } from '@/components/CambiarClaveForm';
import { exigirSesionBasica } from '@/lib/guardias';
import { callbackAmbito } from '@/lib/ambito-config';
import { leerFlujoAmbito, type ParametrosAmbito } from '@/lib/ambito-flujo';

export const dynamic = 'force-dynamic';

export default async function CambiarClavePage({ searchParams }: { searchParams: Promise<ParametrosAmbito> }) {
  // Esta es la única página del panel que se alcanza con la clave temporal
  // todavía puesta: es justamente adonde manda el guardia.
  const sesion = await exigirSesionBasica();
  const obligatorio = !!sesion.password_temporal;
  const solicitudAmbito = leerFlujoAmbito(await searchParams);
  const flujo = obligatorio && solicitudAmbito && (await callbackAmbito()) ? solicitudAmbito : null;

  return (
    <div className="panel__estrecho">
      <h1 className="panel__title">{obligatorio ? 'Cambia tu contraseña temporal' : 'Cambiar contraseña'}</h1>
      <p className="panel__intro">
        {obligatorio
          ? 'La clave con la que entraste es de un solo uso. Elige una propia para seguir.'
          : 'Al guardar se cierran todas las sesiones abiertas con la contraseña anterior.'}
      </p>
      <CambiarClaveForm obligatorio={obligatorio} flujoAmbito={flujo} />
    </div>
  );
}
