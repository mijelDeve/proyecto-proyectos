import { expect, test, type Page } from '@playwright/test';

/** Ambos proyectos de Playwright comparten la base: los nombres llevan el del proyecto. */
const sufijo = (nombre: string) => (nombre === 'movil' ? 'M' : 'E');

async function crearProyectoConTareas(page: Page, nombre: string, tareas: string[]) {
  await page.goto('/proyectos?nuevo=1');
  const hoja = page.getByRole('dialog', { name: 'Nuevo proyecto' });
  await hoja.getByLabel('Nombre').fill(nombre);
  await page.getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(page.getByRole('heading', { name: nombre, level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Tareas', exact: true }).click();
  const titulo = page.getByLabel('Título de la nueva tarea');
  for (const t of tareas) {
    await titulo.fill(t);
    await titulo.press('Enter');
    await expect(page.getByRole('button', { name: t, exact: true })).toBeVisible();
  }
}

async function abrirTarea(page: Page, titulo: string) {
  await page.getByRole('button', { name: titulo, exact: true }).click();
  const hoja = page.getByRole('dialog', { name: 'Editar tarea' });
  await expect(hoja.getByLabel('Título', { exact: true })).toHaveValue(titulo);
  return hoja;
}

test('una dependencia mueve la tarea siguiente, avisa antes y se puede deshacer', async ({
  page,
}, info) => {
  const s = sufijo(info.project.name);
  const previa = `Redactar textos ${s}`;
  const siguiente = `Publicar sitio ${s}`;
  await crearProyectoConTareas(page, `Lanzamiento ${s}`, [previa, siguiente]);

  // Enlazar desde el formulario (la alternativa a conectar barras en el Gantt)
  const hoja = await abrirTarea(page, siguiente);
  const inicio = hoja.getByLabel('Inicio');
  const hoy = await inicio.inputValue();
  await hoja.getByLabel('Tarea que debe terminar antes').selectOption({ label: previa });
  await hoja.getByRole('button', { name: 'Añadir' }).click();

  // Antes de aplicar, dice cuántas tareas cambian y cuáles
  const aviso = page.getByRole('alertdialog', { name: 'Se moverá 1 tarea' });
  await expect(aviso.getByText(siguiente)).toBeVisible();
  await aviso.getByRole('button', { name: 'Mover' }).click();
  await expect(page.getByText('Se movió 1 tarea.')).toBeVisible();
  await expect(inicio).not.toHaveValue(hoy);
  await expect(hoja.getByText(previa)).toBeVisible();

  // Deshacer quita la dependencia y devuelve las fechas
  await hoja.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByText('Cambio deshecho.')).toBeVisible();
  await expect(inicio).toHaveValue(hoy);
  await expect(hoja.getByText('No depende de ninguna tarea.')).toBeVisible();

  // Con la dependencia puesta, mover la previa empuja a la siguiente
  await hoja.getByLabel('Tarea que debe terminar antes').selectOption({ label: previa });
  await hoja.getByRole('button', { name: 'Añadir' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Mover' }).click();
  await expect(page.getByText('Se movió 1 tarea.')).toBeVisible();
  const movida = await inicio.inputValue();
  await hoja.getByRole('button', { name: 'Cerrar' }).click();

  const hojaPrevia = await abrirTarea(page, previa);
  const finPrevia = hojaPrevia.getByLabel('Fin');
  const [a, m, d] = movida.split('-').map(Number);
  const dosDiasDespues = new Date(Date.UTC(a!, m! - 1, d! + 1)).toISOString().slice(0, 10);
  await finPrevia.fill(dosDiasDespues);
  await page.getByRole('button', { name: 'Guardar' }).click();
  const cascada = page.getByRole('alertdialog', { name: 'Se moverá 1 tarea más' });
  await expect(cascada.getByText(siguiente)).toBeVisible();
  await cascada.getByRole('button', { name: 'Mover' }).click();
  await expect(page.getByText('Se movió 1 tarea más.')).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Editar tarea' })).toBeHidden();

  // La vista «Gantt» del móvil es la lista por semanas; en escritorio, el diagrama
  await page.getByRole('link', { name: 'Gantt', exact: true }).click();
  if (info.project.name === 'movil') {
    await expect(page.getByRole('button', { name: new RegExp(`^${siguiente}`) })).toBeVisible();
    await expect(page.getByText(`Después de «${previa}»`)).toBeVisible();
  } else {
    await expect(page.locator('.wx-bar[data-id]').first()).toBeVisible();
    await expect(page.locator('.wx-gantt-holidays .dia-hoy')).toHaveCount(1);
  }
  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(desborde).toBeLessThanOrEqual(0);
});

test('la línea de tiempo muestra los proyectos en marcha', async ({ page }, info) => {
  const s = sufijo(info.project.name);
  await crearProyectoConTareas(page, `Catálogo ${s}`, [`Fotos ${s}`]);
  await page.goto('/linea-de-tiempo');
  await expect(page.getByRole('heading', { name: 'Línea de tiempo', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(`^Catálogo ${s}:`) })).toBeVisible();
  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(desborde).toBeLessThanOrEqual(0);
});
