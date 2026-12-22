import { expect, test } from '@playwright/test';

test('la página de inicio carga sin desbordes horizontales', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Hoy', level: 1 })).toBeVisible();
  const desborde = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(desborde).toBeLessThanOrEqual(0);
});
