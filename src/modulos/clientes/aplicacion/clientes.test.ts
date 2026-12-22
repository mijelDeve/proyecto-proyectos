import { describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import {
  actualizarCliente,
  cambiarArchivoDeCliente,
  crearNuevoCliente,
  listarClientes,
} from './casos-de-uso';
import { ClientesEnMemoria } from './pruebas';

function preparar() {
  let n = 0;
  return { clientes: new ClientesEnMemoria(), reloj: new RelojFijo(), nuevoId: () => `c${++n}` };
}

describe('clientes', () => {
  it('crea un cliente con solo el nombre y limpia los opcionales', async () => {
    const deps = preparar();
    const r = await crearNuevoCliente(deps, { nombre: '  Alma Café  ', correo: ' ', telefono: '' });
    expect(r.ok && r.valor).toMatchObject({
      id: 'c1',
      nombre: 'Alma Café',
      correo: null,
      telefono: null,
    });
  });

  it('rechaza un nombre vacío o un correo inválido, con el campo', async () => {
    const deps = preparar();
    expect(await crearNuevoCliente(deps, { nombre: ' ' })).toMatchObject({
      ok: false,
      error: { campo: 'nombre' },
    });
    expect(await crearNuevoCliente(deps, { nombre: 'A', correo: 'sin-arroba' })).toMatchObject({
      ok: false,
      error: { codigo: 'correo_invalido', campo: 'correo' },
    });
    expect(deps.clientes.filas.size).toBe(0);
  });

  it('edita, archiva y restaura', async () => {
    const deps = preparar();
    await crearNuevoCliente(deps, { nombre: 'Zeta' });
    await crearNuevoCliente(deps, { nombre: 'alfa' });
    await actualizarCliente(deps, 'c1', { nombre: 'Beta', correo: 'hola@beta.pe' });
    expect((await listarClientes(deps)).map((c) => c.nombre)).toEqual(['alfa', 'Beta']);

    await cambiarArchivoDeCliente(deps, 'c2', true);
    expect((await listarClientes(deps)).map((c) => c.nombre)).toEqual(['Beta']);
    expect(await listarClientes(deps, true)).toHaveLength(2);
    await cambiarArchivoDeCliente(deps, 'c2', false);
    expect(await listarClientes(deps)).toHaveLength(2);
  });

  it('avisa si el cliente no existe', async () => {
    expect(await actualizarCliente(preparar(), 'x', { nombre: 'A' })).toMatchObject({
      ok: false,
      error: { codigo: 'cliente_no_encontrado' },
    });
  });
});
