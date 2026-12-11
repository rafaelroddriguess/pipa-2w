import { test, expect } from '@playwright/test';
import { entrar, sairDaConta } from './apoio';

test('gestão cria cliente a partir de um posto sem cliente e vê a equipe', async ({ page }) => {
  await entrar(page, 'gestao@teste.local');
  await page.getByRole('link', { name: 'Clientes' }).click();
  await expect(page.getByTestId('c-ativos')).toContainText('2');
  await expect(page.getByTestId('vencendo')).toContainText('Condomínio Aurora');
  await expect(page.getByTestId('efetivo')).toContainText('Condomínio Aurora');
  const semCliente = page.getByTestId('postos-sem-cliente');
  await expect(semCliente).toContainText('Escola Monte Verde');
  await semCliente.getByRole('listitem').filter({ hasText: 'Escola Monte Verde' }).getByRole('link', { name: 'Criar cliente' }).click();

  await expect(page.getByLabel('Nome usado no dia a dia')).toHaveValue('Escola Monte Verde');
  await expect(page.getByRole('checkbox', { name: /Escola Monte Verde/ })).toBeChecked();
  await page.getByLabel('CNPJ').fill('123');
  await page.getByRole('button', { name: 'Salvar cliente' }).click();
  await expect(page.getByText('CNPJ inválido.')).toBeVisible();

  await expect(page.getByLabel('Nome usado no dia a dia')).toHaveValue('Escola Monte Verde');
  await page.getByLabel('CNPJ').fill('');
  await page.getByLabel('Efetivo contratado (pessoas)').fill('20');
  await page.getByLabel('Valor mensal (R$)').fill('45.000,00');
  await page.getByRole('button', { name: 'Salvar cliente' }).click();
  await expect(page.getByRole('status')).toHaveText('Cliente salvo.');
  await expect(page.getByTestId('ficha-cliente')).toContainText('R$ 45.000,00');

  await page.getByRole('link', { name: /Equipe \(\d+\)/ }).click();
  await expect(page.getByTestId('equipe')).toContainText('Escola Monte Verde');
  await page.getByTestId('equipe').getByRole('link').first().click();
  await expect(page.getByTestId('link-cliente')).toHaveText('Escola Monte Verde');
});

test('fiscal registra reclamação e não vê dados comerciais', async ({ page }) => {
  await entrar(page, 'fiscal@teste.local');
  await page.getByRole('link', { name: 'Clientes' }).click();
  await expect(page.getByTestId('vencendo')).toHaveCount(0);
  await expect(page.getByTestId('postos-sem-cliente')).toHaveCount(0);
  await page.getByLabel('Buscar cliente').fill('aurora');
  await page.getByLabel('Buscar cliente').press('Enter');
  await page.getByRole('list', { name: 'Clientes' }).getByRole('link').first().click();

  await expect(page.getByTestId('ficha-cliente')).not.toContainText('Valor mensal');
  await expect(page.getByText(/1 registro comercial/)).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'Contrato assinado' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Editar cliente' })).toHaveCount(0);

  await page.getByRole('link', { name: 'Novo registro' }).click();
  const tipos = await page.getByLabel('Tipo de registro').locator('option').allTextContents();
  expect(tipos).not.toContain('Contrato / aditivo');
  await page.getByLabel('Tipo de registro').selectOption('RECLAMACAO');
  await page.getByLabel('O que aconteceu').fill('Síndica reclamou de lixo acumulado na garagem.');
  await page.getByRole('button', { name: 'Salvar na ficha do cliente' }).click();
  await expect(page.getByRole('article').first()).toContainText('lixo acumulado na garagem');
  await expect(page.getByRole('article').first()).toContainText('Fiscal Teste');
  await sairDaConta(page);
});

test('cliente sem permissão: RH não edita cadastro', async ({ page }) => {
  await entrar(page, 'rh@teste.local');
  const r = await page.goto('/clientes/novo');
  expect(r?.status()).toBe(403);
});
