import { expect, type Page } from '@playwright/test';
import { authenticator } from 'otplib';

export const SENHA = 'Pipa2026teste';
export const SEGREDO = 'KVKFKRCPNZQUYMLXOVYDSQKJKZDTSRLD';

/** Login completo de usuário do seed (2 etapas já configuradas, termo aceito). */
export async function entrar(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(SENHA);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page).toHaveURL(/\/2fa/);
  await page.getByLabel('Código de 6 dígitos').fill(authenticator.generate(SEGREDO));
  await page.getByRole('button', { name: 'Confirmar' }).click();
  await expect(page).toHaveURL(/\/colaboradores/);
}

/** Encerra a sessão pelo botão (POST). */
export async function sairDaConta(page: Page) {
  await page.goto("/sair");
  await page.getByRole('button', { name: 'Sair' }).click();
  await expect(page).toHaveURL(/\/login/);
}
