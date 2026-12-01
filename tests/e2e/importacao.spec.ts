import { test, expect } from '@playwright/test';
import path from 'node:path';
import { entrar } from './apoio';

test('RH importa planilha: válidas entram com código, erros são listados', async ({ page }) => {
  await entrar(page, 'rh@teste.local');
  await page.goto('/admin/importar');
  await page.getByLabel('Planilha').setInputFiles(path.join(__dirname, '..', 'fixtures', 'colaboradores.csv'));
  await page.getByRole('button', { name: 'Verificar planilha' }).click();
  await expect(page.getByTestId('resumo')).toHaveText('4 prontas para importar · 1 com problema');
  await expect(page.getByRole('list', { name: 'Linhas com problema' })).toContainText('Linha 5: CPF repetido na planilha (já está na linha 2)');
  await page.getByRole('button', { name: 'Importar 4 colaboradores' }).click();
  await expect(page.getByRole('status')).toContainText('4 colaboradores importados (COL-2027-0091 a COL-2027-0094)');

  await page.goto('/colaboradores?q=Ítalo');
  await expect(page.getByRole('link', { name: /Ítalo Mendes Souza/ })).toContainText('COL-2027-0093');

  // mesma planilha de novo: ninguém é duplicado
  await page.goto('/admin/importar');
  await page.getByLabel('Planilha').setInputFiles(path.join(__dirname, '..', 'fixtures', 'colaboradores.csv'));
  await page.getByRole('button', { name: 'Verificar planilha' }).click();
  await expect(page.getByTestId('resumo')).toHaveText('0 prontas para importar · 5 com problema');
});

test('fiscal não acessa a importação', async ({ page }) => {
  await entrar(page, 'fiscal@teste.local');
  await page.goto('/admin/importar');
  await expect(page.getByText('Acesso não permitido')).toBeVisible();
});
