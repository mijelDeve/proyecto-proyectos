import Link from 'next/link';
import { Boton } from '@/compartido/interfaz/boton';
import { EstadoVacio } from '@/compartido/interfaz/estados';

export default function NoEncontrado() {
  return (
    <EstadoVacio
      titulo="No encontramos esta página"
      accion={
        <Boton comoHijo variante="principal">
          <Link href="/">Ir a Hoy</Link>
        </Boton>
      }
    >
      Puede que el enlace esté mal o que lo hayas archivado.
    </EstadoVacio>
  );
}
