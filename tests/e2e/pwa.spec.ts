import { test, expect, devices } from '@playwright/test';
import { entrar } from './apoio';

test('manifesto do app instalável', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m.name).toBe('PIPA');
  expect(m.display).toBe('standalone');
  expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512']);
  for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200);
});

test.describe('no celular', () => {
  const { defaultBrowserType: _ignorado, ...iphone } = devices['iPhone 13'];
  test.use(iphone);
  test('telas sem rolagem horizontal', async ({ page }) => {
    await entrar(page, 'rh@teste.local');
    for (const url of ['/colaboradores', '/clientes', '/painel', '/admin/usuarios', '/admin/importar']) {
      await page.goto(url);
      const largura = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(largura, url).toBeLessThanOrEqual(0);
    }
    await page.goto('/colaboradores?q=COL-2027-0001');
    await page.getByRole('link', { name: /COL-2027-0001/ }).click();
    await page.getByRole('link', { name: 'Novo registro' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
