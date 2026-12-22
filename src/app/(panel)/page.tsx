import { connection } from 'next/server';
import { hoy } from '@/compartido/dominio/reloj';
import { reloj } from '@/composicion/contenedor';

// Etapa 0: página mínima. Las pantallas se construyen cuando se apruebe docs/diseno.md.
export default async function Hoy() {
  await connection();
  const fecha = new Intl.DateTimeFormat('es-PE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${hoy(reloj())}T00:00:00Z`));

  return (
    <main className="mx-auto max-w-2xl px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-8">
      <h1 className="text-2xl font-semibold">Hoy</h1>
      <p className="text-texto-tenue mt-1 capitalize tabular-nums">{fecha}</p>
      <p className="text-texto-tenue mt-6">Etapa 0: base del proyecto lista.</p>
    </main>
  );
}
