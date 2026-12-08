import Link from 'next/link';

export function CrmNavegacion({ actual }: { actual: 'interesados' | 'propiedades' }) {
  return (
    <nav className="crm-navegacion" aria-label="Secciones del CRM">
      <Link href="/panel/crm" aria-current={actual === 'interesados' ? 'page' : undefined}>Interesados</Link>
      <Link href="/panel/crm/propiedades" aria-current={actual === 'propiedades' ? 'page' : undefined}>Por propiedad</Link>
    </nav>
  );
}
