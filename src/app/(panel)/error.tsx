'use client';

import { Boton } from '@/compartido/interfaz/boton';
import { EstadoVacio } from '@/compartido/interfaz/estados';

export default function ErrorDelPanel({ reset }: { error: Error; reset: () => void }) {
  return (
    <EstadoVacio
      titulo="No se pudo cargar esta pantalla"
      accion={
        <Boton variante="principal" onClick={reset}>
          Reintentar
        </Boton>
      }
    >
      Puede ser un problema momentáneo con la base de datos. Tus datos no se han perdido.
    </EstadoVacio>
  );
}
