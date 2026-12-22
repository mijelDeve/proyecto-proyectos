import { expect, test, type Page } from '@playwright/test';

/** Ambos proyectos de Playwright comparten la base: los nombres llevan el del proyecto. */
const sufijo = (nombre: string) => (nombre === 'movil' ? 'M' : 'E');

async function sinDesborde(page: Page) {
  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(desborde).toBeLessThanOrEqual(0);
}

test('crear un cliente, un proyecto freelance y sus tareas', async ({ page }, info) => {
  const s = sufijo(info.project.name);
  const cliente = `Estudio Andino ${s}`;
  const proyecto = `Web de reservas ${s}`;

  // Cliente
  await page.goto('/clientes');
  await page.getByRole('button', { name: 'Nuevo cliente' }).first().click();
  const hojaCliente = page.getByRole('dialog', { name: 'Nuevo cliente' });
  await hojaCliente.getByLabel('Nombre').fill(cliente);
  await hojaCliente.getByLabel('Correo').fill('hola@ejemplo.pe');
  await page.getByRole('button', { name: 'Crear cliente' }).click();
  await expect(page.getByRole('heading', { name: cliente, level: 1 })).toBeVisible();

  // Proyecto freelance: sin cliente no se puede crear
  await page.goto('/proyectos');
  await page.getByRole('button', { name: 'Nuevo proyecto' }).first().click();
  const hoja = page.getByRole('dialog', { name: 'Nuevo proyecto' });
  await hoja.getByLabel('Nombre').fill(proyecto);
  await hoja.getByText('Freelance', { exact: true }).click();
  await page.getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(hoja.getByText('Un proyecto freelance necesita un cliente.')).toBeVisible();
  await hoja.getByLabel('Cliente').selectOption({ label: cliente });
  await page.getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(page.getByRole('heading', { name: proyecto, level: 1 })).toBeVisible();

  // Tarea creada solo con el título
  await page.getByRole('link', { name: 'Tareas', exact: true }).click();
  const titulo = page.getByLabel('Título de la nueva tarea');
  await titulo.fill(`Maqueta de la portada ${s}`);
  await titulo.press('Enter');
  await expect(
    page.getByRole('button', { name: `Maqueta de la portada ${s}`, exact: true }),
  ).toBeVisible();
  await expect(titulo).toHaveValue('');

  // Cambio de estado desde la fila
  await page
    .getByRole('button', { name: new RegExp(`Estado de «Maqueta de la portada ${s}»: Por hacer`) })
    .click();
  await page.getByRole('menuitemradio', { name: 'En curso' }).click();
  await expect(
    page.getByRole('button', {
      name: new RegExp(`Estado de «Maqueta de la portada ${s}»: En curso`),
    }),
  ).toBeVisible();

  // Aparece en «Hoy»
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: `Maqueta de la portada ${s}`, exact: true }),
  ).toBeVisible();
  await sinDesborde(page);
});

test('reabrir una tarea hecha pide el nuevo avance', async ({ page }, info) => {
  const s = sufijo(info.project.name);
  await page.goto('/proyectos?nuevo=1');
  const hoja = page.getByRole('dialog', { name: 'Nuevo proyecto' });
  await hoja.getByLabel('Nombre').fill(`Mudanza ${s}`);
  await page.getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(page.getByRole('heading', { name: `Mudanza ${s}`, level: 1 })).toBeVisible();

  await page.getByRole('link', { name: 'Tareas', exact: true }).click();
  await page.getByLabel('Título de la nueva tarea').fill('Embalar libros');
  await page.getByLabel('Título de la nueva tarea').press('Enter');
  const estado = page.getByRole('button', { name: /Estado de «Embalar libros»/ });
  await estado.click();
  await page.getByRole('menuitemradio', { name: 'Hecha' }).click();
  await expect(
    page.getByRole('button', { name: /Estado de «Embalar libros»: Hecha/ }),
  ).toBeVisible();

  await page.getByRole('button', { name: /Estado de «Embalar libros»: Hecha/ }).click();
  await page.getByRole('menuitemradio', { name: 'En curso' }).click();
  const reabrir = page.getByRole('dialog', { name: 'Reabrir tarea' });
  await reabrir.getByLabel('Avance (%)').fill('40');
  await reabrir.getByRole('button', { name: 'Reabrir' }).click();
  await expect(page.getByText('En curso · 40 %')).toBeVisible();
  await sinDesborde(page);
});

test('todo funciona con el teclado', async ({ page }, info) => {
  test.skip(info.project.name === 'movil', 'El teclado físico se prueba en escritorio');
  await page.goto('/proyectos?nuevo=1');
  const hoja = page.getByRole('dialog', { name: 'Nuevo proyecto' });
  await expect(hoja.getByLabel('Nombre')).toBeFocused();
  await page.keyboard.type('Huerto en casa');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Huerto en casa', level: 1 })).toBeVisible();

  await page.getByRole('link', { name: 'Tareas', exact: true }).focus();
  await page.keyboard.press('Enter');
  const titulo = page.getByLabel('Título de la nueva tarea');
  await titulo.focus();
  await page.keyboard.type('Comprar semillas');
  await page.keyboard.press('Enter');
  // Tras crear, el foco vuelve al campo para la siguiente tarea
  await expect(titulo).toHaveValue('');
  await expect(titulo).toBeFocused();

  // Estado: foco en el botón, Intro abre el menú, flechas y Intro eligen
  const estado = page.getByRole('button', { name: /Estado de «Comprar semillas»/ });
  await estado.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitemradio', { name: 'Por hacer' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'En curso' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(
    page.getByRole('button', { name: /Estado de «Comprar semillas»: En curso/ }),
  ).toBeVisible();

  // El formulario se abre con Intro y se cierra con Escape, y el foco vuelve a la fila
  const abrir = page.getByRole('button', { name: 'Comprar semillas', exact: true });
  await abrir.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Editar tarea' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(abrir).toBeFocused();
});
