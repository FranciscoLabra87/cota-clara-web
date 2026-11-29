'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, type FormEvent } from 'react';
import { Icon } from './Icon';
import type { Operacion } from '@/data/properties';
import { catalogosPorOperacion } from '@/data/site';

export function SearchBar({ comunas }: { comunas: Record<Operacion, string[]> }) {
  const router = useRouter();
  const id = useId();
  const [operacion, setOperacion] = useState<Operacion>('arriendo');
  const [comuna, setComuna] = useState('');

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ruta = catalogosPorOperacion[operacion];
    const params = new URLSearchParams();
    if (comuna) params.set('comuna', comuna);
    router.push(params.size ? `${ruta}?${params}` : ruta);
  }

  return (
    <form className="search" action="/propiedades" onSubmit={onSubmit} role="search" aria-label="Buscar propiedades">
      <fieldset className="search__operation">
        <legend className="visually-hidden">Operación</legend>
        <div className="search__tabs">
          {(['arriendo', 'venta'] as const).map((op) => (
            <label className="search__choice" key={op}>
              <input
                className="visually-hidden"
                type="radio"
                name="operacion"
                value={op}
                checked={operacion === op}
                onChange={() => {
                  setOperacion(op);
                  if (!comunas[op].includes(comuna)) setComuna('');
                }}
              />
              <span className="search__tab">{op === 'arriendo' ? 'Arrendar' : 'Comprar'}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="search__fields">
        <div className="field">
          <label className="field__label" htmlFor={`${id}-comuna`}>Comuna</label>
          <select className="field__control field__control--select" id={`${id}-comuna`} name="comuna" value={comuna} onChange={(event) => setComuna(event.target.value)}>
            <option value="">Todas las comunas</option>
            {comunas[operacion].map((opcion) => <option key={opcion}>{opcion}</option>)}
          </select>
        </div>
        <button type="submit" className="button button--primary search__submit">
          <Icon name="search" className="button__icon button__icon--static" />
          Buscar propiedades
        </button>
      </div>
    </form>
  );
}
