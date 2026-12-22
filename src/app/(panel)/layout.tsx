import { connection } from 'next/server';
import { Navegacion } from '@/compartido/interfaz/navegacion';
import { proyectos } from '@/composicion/contenedor';

export default async function LayoutDelPanel({ children }: { children: React.ReactNode }) {
  await connection();
  const enMarcha = await proyectos.listarProyectos();
  return (
    <div className="flex min-h-dvh">
      <Navegacion
        proyectos={enMarcha.map(({ proyecto: p }) => ({
          id: p.id,
          nombre: p.nombre,
          color: p.color,
        }))}
      />
      <main className="mx-auto w-full max-w-5xl min-w-0 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:px-10 lg:pt-8 lg:pb-12">
        {children}
      </main>
    </div>
  );
}
