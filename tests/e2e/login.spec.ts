import { test, expect } from '@playwright/test';
import { authenticator } from 'otplib';
import { entrar, SENHA, sairDaConta } from './apoio';

test('primeiro acesso: configura 2 etapas e aceita o termo', async ({ page }) => {
  await page.goto('/colaboradores');
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel('E-mail').fill('novo@teste.local');
  await page.getByLabel('Senha').fill(SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  const segredo = (await page.getByTestId('segredo-totp').textContent())!.trim();
  await page.getByLabel('Código de 6 dígitos').fill('000000');
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page.locator('.erro')).toContainText('Código inválido');
  await page.getByLabel('Código de 6 dígitos').fill(authenticator.generate(segredo));
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page).toHaveURL(/\/termo/);
  await page.getByRole('button', { name: 'Aceitar e continuar' }).click();
  await expect(page.locator('.erro')).toBeVisible();
  await page.getByLabel('Li e concordo com o termo de ciência.').check();
  await page.getByRole('button', { name: 'Aceitar e continuar' }).click();
  await expect(page).toHaveURL(/\/colaboradores/);

  // segundo acesso: não mostra QR nem termo
  await sairDaConta(page);
  await page.getByLabel('E-mail').fill('novo@teste.local');
  await page.getByLabel('Senha').fill(SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByTestId('segredo-totp')).toHaveCount(0);
  await page.getByLabel('Código de 6 dígitos').fill(authenticator.generate(segredo));
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page).toHaveURL(/\/colaboradores/);
});

test('sem o código, não passa da verificação', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill('fiscal@teste.local');
  await page.getByLabel('Senha').fill(SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/2fa/);
  await page.goto('/colaboradores');
  await expect(page).toHaveURL(/\/2fa/);
});

test('5 senhas erradas bloqueiam por 15 minutos', async ({ page }) => {
  for (let i = 0; i < 5; i++) {
    await page.goto('/login');
    await page.getByLabel('E-mail').fill('fiscal2@teste.local');
    await page.getByLabel('Senha').fill('errada123456');
    await page.getByRole('button', { name: 'Entrar' }).click();
  }
  await expect(page.locator('.erro')).toContainText('bloqueado');
  await page.getByLabel('E-mail').fill('fiscal2@teste.local');
  await page.getByLabel('Senha').fill(SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.locator('.erro')).toContainText('bloqueado');
});

test('usuário do seed entra direto', async ({ page }) => {
  await entrar(page, 'rh@teste.local');
  await expect(page.getByText('RH Teste')).toBeVisible();
});
