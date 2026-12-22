import { expect, test } from '@playwright/test';

/** Ambos proyectos de Playwright comparten la base: los nombres llevan el del proyecto. */
const sufijo = (nombre: string) => (nombre === 'movil' ? 'M' : 'E');

test('una tarea del backlog no tiene fechas, se planifica y puede volver al backlog', async ({
  page,
}, info) => {
  const s = sufijo(info.project.name);
  const idea = `Idea de portada ${s}`;
  const nombre = `Revista ${s}`;

  await page.goto('/proyectos?nuevo=1');
  await page.getByRole('dialog', { name: 'Nuevo proyecto' }).getByLabel('Nombre').fill(nombre);
  await page.getByRole('button', { name: 'Crear proyecto' }).click();
  await expect(page.getByRole('heading', { name: nombre, level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Tareas', exact: true }).click();

  // Al backlog con solo el título
  const backlog = page.getByRole('region', { name: 'Backlog' });
  const titulo = page.getByLabel('Nueva tarea del backlog');
  await titulo.fill(idea);
  await titulo.press('Enter');
  await expect(backlog.getByRole('button', { name: idea, exact: true })).toBeVisible();
  await expect(backlog.getByText('Sin fechas', { exact: true })).toBeVisible();
  await expect(backlog.getByText('1 tarea', { exact: true })).toBeVisible();

  // Planificar: el formulario abre con las fechas a la vista
  await backlog.getByRole('button', { name: `Acciones de «${idea}»` }).click();
  await page.getByRole('menuitem', { name: 'Planificar' }).click();
  const hoja = page.getByRole('dialog', { name: 'Editar tarea' });
  await expect(hoja.getByLabel('Con fechas')).toBeChecked();
  await expect(hoja.getByLabel('Inicio')).toBeVisible();
  await hoja.getByRole('button', { name: 'Guardar' }).click();
  await expect(hoja).toBeHidden();
  await expect(backlog.getByText('0 tareas', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: idea, exact: true })).toBeVisible();

  // Y de vuelta al backlog desde el formulario
  await page.getByRole('button', { name: idea, exact: true }).click();
  await hoja.getByText('Backlog (sin fechas)', { exact: true }).click();
  await expect(hoja.getByLabel('Backlog (sin fechas)')).toBeChecked();
  await expect(hoja.getByLabel('Inicio')).toBeHidden();
  await hoja.getByRole('button', { name: 'Guardar' }).click();
  await expect(hoja).toBeHidden();
  await expect(backlog.getByRole('button', { name: idea, exact: true })).toBeVisible();

  // Fuera del cronograma mientras no tenga fechas
  await page.getByRole('link', { name: 'Gantt', exact: true }).click();
  await expect(page.getByText(idea)).toHaveCount(0);
});
