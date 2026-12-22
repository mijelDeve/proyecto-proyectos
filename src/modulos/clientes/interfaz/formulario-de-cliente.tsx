'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { avisar, avisarError } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { AreaDeTexto, Campo, Entrada } from '@/compartido/interfaz/campos';
import { Hoja } from '@/compartido/interfaz/hoja';
import type { Cliente } from '../dominio/cliente';
import { guardarCliente } from './acciones';

export function FormularioDeCliente({
  abierta,
  alCambiar,
  cliente,
}: {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  cliente?: Cliente;
}) {
  const router = useRouter();
  return (
    <Hoja
      abierta={abierta}
      alCambiar={alCambiar}
      titulo={cliente ? 'Editar cliente' : 'Nuevo cliente'}
      pie={
        <>
          <Boton variante="principal" type="submit" form="formulario-de-cliente">
            {cliente ? 'Guardar' : 'Crear cliente'}
          </Boton>
          <Boton onClick={() => alCambiar(false)}>Cancelar</Boton>
        </>
      }
    >
      {abierta && (
        <Contenido
          cliente={cliente}
          alGuardar={(id) => {
            alCambiar(false);
            if (!cliente) {
              avisar('Cliente creado.');
              router.push(`/clientes/${id}`);
            }
          }}
        />
      )}
    </Hoja>
  );
}

function Contenido({ cliente, alGuardar }: { cliente?: Cliente; alGuardar: (id: string) => void }) {
  const [nombre, setNombre] = useState(cliente?.nombre ?? '');
  const [correo, setCorreo] = useState(cliente?.correo ?? '');
  const [telefono, setTelefono] = useState(cliente?.telefono ?? '');
  const [notas, setNotas] = useState(cliente?.notas ?? '');
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [, iniciar] = useTransition();

  return (
    <form
      id="formulario-de-cliente"
      noValidate
      className="flex flex-col gap-5 pb-2"
      onSubmit={(e) => {
        e.preventDefault();
        iniciar(async () => {
          const r = await guardarCliente(cliente?.id ?? null, { nombre, correo, telefono, notas });
          if (!r.ok) {
            setErrores(r.campos ?? {});
            if (!r.campos) avisarError(r.mensaje);
            return;
          }
          alGuardar(r.valor.id);
        });
      }}
    >
      <Campo etiqueta="Nombre" error={errores.nombre}>
        {(control) => (
          <Entrada
            {...control}
            value={nombre}
            data-enfoque={!cliente || undefined}
            onChange={(e) => setNombre(e.target.value)}
          />
        )}
      </Campo>
      <Campo etiqueta="Correo" error={errores.correo}>
        {(control) => (
          <Entrada
            {...control}
            type="email"
            inputMode="email"
            autoComplete="off"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
        )}
      </Campo>
      <Campo etiqueta="Teléfono" error={errores.telefono}>
        {(control) => (
          <Entrada
            {...control}
            type="tel"
            inputMode="tel"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
          />
        )}
      </Campo>
      <Campo etiqueta="Notas" error={errores.notas}>
        {(control) => (
          <AreaDeTexto {...control} value={notas} onChange={(e) => setNotas(e.target.value)} />
        )}
      </Campo>
    </form>
  );
}
