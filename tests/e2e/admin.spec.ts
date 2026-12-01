import { test, expect } from '@playwright/test';
import { authenticator } from 'otplib';
import { entrar, sairDaConta } from './apoio';

test('gestão cria fiscal, que entra com 2 etapas; desativar encerra a sessão', async ({ page, browser }) => {
  await entrar(page, 'gestao@teste.local');
  await page.goto('/admin/usuarios');
  await page.getByLabel('Nome').fill('Fiscal Nova');
  await page.getByLabel('E-mail').fill('fiscal.nova@teste.local');
  await page.getByLabel('Senha inicial').fill('curta');
  await page.getByRole('button', { name: 'Criar usuário' }).click();
  await expect(page.locator('.erro')).toContainText('10 caracteres');
  await page.getByLabel('Nome').fill('Fiscal Nova');
  await page.getByLabel('E-mail').fill('fiscal.nova@teste.local');
  await page.getByLabel('Senha inicial').fill('Inicial2026xyz');
  await page.getByRole('button', { name: 'Criar usuário' }).click();
  await expect(page.getByRole('list', { name: 'Usuários' })).toContainText('fiscal.nova@teste.local · Fiscal · 2 etapas pendente');

  const outro = await browser.newContext();
  const p2 = await outro.newPage();
  await p2.goto('/login');
  await p2.getByLabel('E-mail').fill('fiscal.nova@teste.local');
  await p2.getByLabel('Senha').fill('Inicial2026xyz');
  await p2.getByRole('button', { name: 'Entrar' }).click();
  const segredo = (await p2.getByTestId('segredo-totp').textContent())!.trim();
  await p2.getByLabel('Código de 6 dígitos').fill(authenticator.generate(segredo));
  await p2.getByRole('button', { name: 'Confirmar' }).click();
  await p2.getByLabel('Li e concordo com o termo de ciência.').check();
  await p2.getByRole('button', { name: 'Aceitar e continuar' }).click();
  await expect(p2).toHaveURL(/\/colaboradores/);

  await page.getByRole('button', { name: 'Desativar Fiscal Nova' }).click();
  await expect(page.getByRole('list', { name: 'Usuários' })).toContainText('(desativado)');
  await p2.goto('/colaboradores');
  await expect(p2).toHaveURL(/\/login/);
  await outro.close();
});

test('painel mostra as métricas do piloto e é fechado para fiscal', async ({ page }) => {
  await entrar(page, 'rh@teste.local');
  await page.goto('/painel');
  await expect(page.getByTestId('prazo')).toContainText('%');
  await expect(page.getByTestId('fiscais')).toContainText(/\d+ de \d+/);
  await sairDaConta(page);
  await entrar(page, 'fiscal@teste.local');
  await page.goto('/painel');
  await expect(page.getByText('Acesso não permitido')).toBeVisible();
});
