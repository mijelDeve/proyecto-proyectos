// API pública del módulo de clientes.
export type { Cliente, DatosDeCliente, ErrorDeCliente } from './dominio/cliente';
export { tablaDeClientes } from './infraestructura/clientes.esquema';
export { PantallaDeClientes } from './interfaz/pantalla-de-clientes';
export { FichaDeCliente } from './interfaz/ficha-de-cliente';
