import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { entrar, sairDaConta } from './apoio';

const db = new PrismaClient();
test.afterAll(() => db.$disconnect());

test('RH desliga colaborador: exige motivo, registra no prontuário e sai do quadro', async ({ page }) => {
  const c = await db.colaborador.findFirstOrThrow({ where: { codigo: 'COL-2027-0010' } });
  await entrar(page, 'rh@teste.local');
  const totalAntes = Number(await page.getByTestId('q-total').locator('div').last().textContent());
  await page.goto(`/colaboradores/${c.id}`);
  await page.getByRole('link', { name: 'Editar cadastro' }).click();

  await page.getByLabel('Situação').selectOption('Desligado');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('p.erro')).toHaveText('Informe o motivo da mudança de situação.');

  await page.getByLabel('Situação').selectOption('Desligado');
  await page.getByLabel('Motivo / observação').fill('Pedido de demissão');
  await page.getByLabel('Matrícula').fill('9010');
  await page.getByLabel('Salário').fill('2.020,33');
  await page.getByLabel('PIS').fill('106.40607.02.8');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByRole('status')).toHaveText('Cadastro atualizado.');
  await expect(page.getByTestId('situacao')).toHaveText('Desligado');
  await expect(page.getByRole('article').first()).toContainText('Situação: Ativo → Desligado');
  await expect(page.getByRole('article').first()).toContainText('Motivo: Pedido de demissão');
  await expect(page.getByTestId('ficha')).toContainText('Matrícula9010');
  await expect(page.getByTestId('ficha')).toContainText('PIS106.40607.02.8');
  await expect(page.getByTestId('ficha')).toContainText(/Salário\s*R\$\s*2\.020,33/);
  await expect(page.getByRole('article').first()).not.toContainText('2.020');

  await page.goto('/colaboradores');
  await expect(page.getByTestId('q-total')).toContainText(String(totalAntes - 1));
  await page.goto('/colaboradores?q=9010');
  await expect(page.getByRole('list', { name: 'Colaboradores' })).toContainText('Desligado');

  const audit = await db.auditoria.findFirst({ where: { acao: 'CADASTRO_EDITADO', alvoId: c.id } });
  expect(audit?.detalhe).toMatchObject({ pessoais: ['Matrícula', 'Salário', 'PIS'] });
});

test('fiscal não edita cadastro', async ({ page }) => {
  const c = await db.colaborador.findFirstOrThrow({ where: { codigo: 'COL-2027-0011' } });
  await entrar(page, 'fiscal@teste.local');
  await page.goto(`/colaboradores/${c.id}`);
  await expect(page.getByRole('link', { name: 'Editar cadastro' })).toHaveCount(0);
  await expect(page.getByTestId('ficha')).toHaveCount(0);
  await expect(page.getByText(/Salário|PIS|CTPS/)).toHaveCount(0);
  await page.goto(`/colaboradores/${c.id}/editar`);
  await expect(page.getByText('Acesso não permitido')).toBeVisible();
  await sairDaConta(page);
});
