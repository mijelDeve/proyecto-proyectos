'use client';

import { ArchiveIcon, ArchiveRestoreIcon, MailIcon, PencilIcon, PhoneIcon } from 'lucide-react';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { avisar, avisarError } from '@/compartido/interfaz/avisos';
import { Boton } from '@/compartido/interfaz/boton';
import { Cabecera, TituloDeSeccion } from '@/compartido/interfaz/cabecera';
import { Confirmacion } from '@/compartido/interfaz/confirmacion';
import type { Cliente } from '../dominio/cliente';
import { archivarCliente } from './acciones';
import { FormularioDeCliente } from './formulario-de-cliente';

/** Datos del cliente; sus proyectos llegan ya renderizados desde la página. */
export function FichaDeCliente({ cliente, proyectos }: { cliente: Cliente; proyectos: ReactNode }) {
  const [editando, setEditando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const archivado = cliente.archivadoEn !== null;

  async function cambiarArchivo(archivar: boolean) {
    const r = await archivarCliente(cliente.id, archivar);
    if (!r.ok) return avisarError(r.mensaje);
    avisar(archivar ? 'Cliente archivado.' : 'Cliente restaurado.');
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          href="/clientes"
          className="text-secundario hover:text-texto inline-flex min-h-11 items-center text-sm lg:min-h-8"
        >
          ← Clientes
        </Link>
        <Cabecera
          titulo={cliente.nombre}
          subtitulo={archivado ? 'Archivado' : undefined}
          acciones={
            <>
              <Boton onClick={() => setEditando(true)}>
                <PencilIcon aria-hidden />
                Editar
              </Boton>
              {archivado ? (
                <Boton variante="fantasma" onClick={() => cambiarArchivo(false)}>
                  <ArchiveRestoreIcon aria-hidden />
                  Restaurar
                </Boton>
              ) : (
                <Boton
                  variante="fantasma"
                  tamano="icono"
                  aria-label="Archivar cliente"
                  onClick={() => setConfirmando(true)}
                >
                  <ArchiveIcon aria-hidden />
                </Boton>
              )}
            </>
          }
        />
      </div>

      <section>
        <TituloDeSeccion>Contacto</TituloDeSeccion>
        <dl className="rounded-panel border-borde bg-superficie flex flex-col gap-2 border px-4 py-3 text-sm">
          <div className="flex items-center gap-2">
            <dt>
              <MailIcon aria-label="Correo" className="text-tenue size-4" />
            </dt>
            <dd className="min-w-0 break-words">
              {cliente.correo ? (
                <a
                  href={`mailto:${cliente.correo}`}
                  className="text-acento underline-offset-2 hover:underline"
                >
                  {cliente.correo}
                </a>
              ) : (
                <span className="text-secundario">Sin correo</span>
              )}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt>
              <PhoneIcon aria-label="Teléfono" className="text-tenue size-4" />
            </dt>
            <dd>
              {cliente.telefono ? (
                <a
                  href={`tel:${cliente.telefono}`}
                  className="text-acento underline-offset-2 hover:underline"
                >
                  {cliente.telefono}
                </a>
              ) : (
                <span className="text-secundario">Sin teléfono</span>
              )}
            </dd>
          </div>
        </dl>
      </section>

      {cliente.notas && (
        <section>
          <TituloDeSeccion>Notas</TituloDeSeccion>
          <p className="rounded-panel border-borde bg-superficie border px-4 py-3 text-sm break-words whitespace-pre-wrap">
            {cliente.notas}
          </p>
        </section>
      )}

      <section>
        <TituloDeSeccion>Proyectos</TituloDeSeccion>
        {proyectos}
      </section>

      <FormularioDeCliente abierta={editando} alCambiar={setEditando} cliente={cliente} />
      <Confirmacion
        abierta={confirmando}
        alCambiar={setConfirmando}
        titulo="¿Archivar este cliente?"
        descripcion="Dejará de aparecer en la lista y al elegir cliente. Sus proyectos no cambian. Puedes restaurarlo desde «Archivados»."
        accion="Archivar"
        alConfirmar={() => cambiarArchivo(true)}
      />
    </div>
  );
}
