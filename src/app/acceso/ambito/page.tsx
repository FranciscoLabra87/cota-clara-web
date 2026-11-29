import type { Metadata } from 'next';
import { Logo } from '@/components/Logo';
import { callbackAmbito } from '@/lib/ambito-config';
import { leerFlujoAmbito, rutaFlujoAmbito, type ParametrosAmbito } from '@/lib/ambito-flujo';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Acceso a Ámbito',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default async function AccesoAmbitoPage({ searchParams }: { searchParams: Promise<ParametrosAmbito> }) {
  const flujo = leerFlujoAmbito(await searchParams);
  const disponible = flujo && await callbackAmbito();

  return (
    <div className="acceso">
      <div className="acceso__card">
        <div className="acceso__brand">
          <Logo variant="color" />
        </div>
        <h1 className="acceso__title">Acceso a Ámbito</h1>
        {flujo && disponible ? (
          <>
            <p className="acceso__intro">Usa tu cuenta corporativa de Cota Clara para entrar a Ámbito.</p>
            <a className="button button--primary button--block" href={rutaFlujoAmbito('/acceso/ambito/continuar', flujo)}>
              Continuar con Cota Clara
            </a>
          </>
        ) : (
          <p className="acceso__intro">Para entrar, vuelve a iniciar el acceso desde el sitio de Ámbito.</p>
        )}
      </div>
    </div>
  );
}
