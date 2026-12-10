import { test, expect } from '@playwright/test';
import path from 'node:path';
import { entrar } from './apoio';

test('RH importa planilha: válidas entram com código, erros são listados', async ({ page }) => {
  await entrar(page, 'rh@teste.local');
  await page.goto('/admin/importar');
  await page.getByLabel('Planilha').setInputFiles(path.join(__dirname, '..', 'fixtures', 'colaboradores.csv'));
  await page.getByRole('button', { name: 'Verificar planilha' }).click();
  await expect(page.getByTestId('resumo')).toHaveText('4 prontas para importar · 0 atualizações · 1 com problema');
  await expect(page.getByRole('list', { name: 'Linhas com problema' })).toContainText('Linha 5: CPF repetido na planilha (já está na linha 2)');
  await page.getByRole('button', { name: 'Importar 4 colaboradores' }).click();
  await expect(page.getByRole('status')).toContainText('4 colaboradores importados (COL-2027-0091 a COL-2027-0094)');

  await page.goto('/colaboradores?q=Ítalo');
  await expect(page.getByRole('link', { name: /Ítalo Mendes Souza/ })).toContainText('COL-2027-0093');

  // mesma planilha de novo: ninguém é duplicado
  await page.goto('/admin/importar');
  await page.getByLabel('Planilha').setInputFiles(path.join(__dirname, '..', 'fixtures', 'colaboradores.csv'));
  await page.getByRole('button', { name: 'Verificar planilha' }).click();
  await expect(page.getByTestId('resumo')).toHaveText('0 prontas para importar · 0 atualizações · 1 com problema · 4 sem alteração');

  // planilha do RH com matrícula e admissão atualiza o cadastro, sem duplicar
  await page.getByLabel('Planilha').setInputFiles(path.join(__dirname, '..', 'fixtures', 'atualizacao.csv'));
  await page.getByRole('button', { name: 'Verificar planilha' }).click();
  await expect(page.getByTestId('resumo')).toHaveText('0 prontas para importar · 1 atualizações · 0 com problema');
  await expect(page.getByRole('list', { name: 'Atualizações' })).toContainText('Ítalo Mendes Souza · muda matrícula, posto, admissão');
  await page.getByRole('button', { name: 'Atualizar 1' }).click();
  await expect(page.getByRole('status')).toContainText('1 cadastros atualizados');
  await page.goto('/colaboradores?q=Ítalo');
  await expect(page.getByRole('link', { name: /Ítalo Mendes Souza/ })).toHaveCount(1);
  await page.getByRole('link', { name: /Ítalo Mendes Souza/ }).click();
  await expect(page.getByTestId('ficha')).toContainText('Matrícula512');
  await expect(page.getByTestId('ficha')).toContainText('Admissão03/02/2025');
});

test('fiscal não acessa a importação', async ({ page }) => {
  await entrar(page, 'fiscal@teste.local');
  await page.goto('/admin/importar');
  await expect(page.getByText('Acesso não permitido')).toBeVisible();
});
