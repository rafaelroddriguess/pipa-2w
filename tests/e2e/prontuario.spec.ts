import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import path from 'node:path';
import { entrar, sairDaConta } from './apoio';

const db = new PrismaClient();
test.afterAll(() => db.$disconnect());
const fixture = (n: string) => path.join(__dirname, '..', 'fixtures', n);

test('fiscal registra ocorrência com foto e ela aparece no topo', async ({ page }) => {
  const c = await db.colaborador.findFirstOrThrow({ where: { codigo: 'COL-2027-0010' } });
  await entrar(page, 'fiscal@teste.local');
  await page.goto(`/colaboradores/${c.id}`);
  await page.getByRole('link', { name: 'Novo registro' }).click();
  await page.getByLabel('Tipo de registro').selectOption('OCORRENCIA');
  await page.getByLabel('O que aconteceu').fill('Encontrado sem uniforme no posto às 7h, orientado a trocar.');
  await page.getByLabel('Adicionar foto ou PDF').setInputFiles(fixture('foto.png'));
  await expect(page.getByText('foto.png')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  await expect(page).toHaveURL(new RegExp(`/colaboradores/${c.id}#r-`));
  const primeiro = page.getByRole('article').first();
  await expect(primeiro).toContainText('Encontrado sem uniforme no posto');
  await expect(primeiro).toContainText('Fiscal Teste');
  const img = primeiro.getByRole('img', { name: 'foto.png' });
  await expect(img).toBeVisible();
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(40);
});

test('atestado é restrito para o fiscal, inclusive pela URL do anexo', async ({ page, request }) => {
  const c = await db.colaborador.findFirstOrThrow({ where: { codigo: 'COL-2027-0011' } });
  await entrar(page, 'rh@teste.local');
  await page.goto(`/colaboradores/${c.id}/novo?tipo=ATESTADO`);
  await page.getByLabel('O que aconteceu').fill('Atestado médico de 3 dias, CID informado ao RH.');
  await page.getByLabel('Adicionar foto ou PDF').setInputFiles(fixture('atestado.pdf'));
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  await expect(page.getByRole('article').first()).toContainText('Atestado médico de 3 dias');
  const anexo = await db.anexo.findFirstOrThrow({ where: { registro: { colaboradorId: c.id, tipo: 'ATESTADO' } }, orderBy: { criadoEm: 'desc' } });

  await sairDaConta(page);
  await entrar(page, 'fiscal@teste.local');
  await page.goto(`/colaboradores/${c.id}`);
  await expect(page.getByText('Atestado médico de 3 dias')).toHaveCount(0);
  await expect(page.getByText('Registro restrito').first()).toBeVisible();
  await expect(page.getByText(/CPF:/)).toHaveCount(0);
  const res = await page.request.get(`/api/anexos/${anexo.id}`);
  expect(res.status()).toBe(403);
  const fiscal = await db.usuario.findUniqueOrThrow({ where: { email: 'fiscal@teste.local' } });
  expect(await db.auditoria.count({ where: { acao: 'ANEXO_NEGADO', alvoId: anexo.id, usuarioId: fiscal.id } })).toBe(1);
  expect((await request.get(`/api/anexos/${anexo.id}`)).status()).toBe(401);
});

test('sem conexão, o texto e a foto ficam guardados no aparelho', async ({ page, context }) => {
  const c = await db.colaborador.findFirstOrThrow({ where: { codigo: 'COL-2027-0012' } });
  await entrar(page, 'fiscal@teste.local');
  await page.goto(`/colaboradores/${c.id}/novo`);
  await page.getByLabel('O que aconteceu').fill('Saiu do posto sem avisar por 30 minutos.');
  await page.getByLabel('Adicionar foto ou PDF').setInputFiles(fixture('foto.png'));
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  await expect(page.locator('.erro')).toContainText('ficou guardado neste aparelho');
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByLabel('O que aconteceu')).toHaveValue('Saiu do posto sem avisar por 30 minutos.');
  await expect(page.getByText('foto.png')).toBeVisible();
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  await expect(page.getByRole('article').first()).toContainText('Saiu do posto sem avisar');
  await page.goto(`/colaboradores/${c.id}/novo`);
  await expect(page.getByLabel('O que aconteceu')).toHaveValue('');
});

test('correção pelo autor mantém o original marcado', async ({ page }) => {
  const c = await db.colaborador.findFirstOrThrow({ where: { codigo: 'COL-2027-0013' } });
  await entrar(page, 'fiscal@teste.local');
  await page.goto(`/colaboradores/${c.id}/novo?tipo=ANOTACAO`);
  await page.getByLabel('O que aconteceu').fill('Texto com erro de digitação.');
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  await page.getByRole('article').first().getByRole('link', { name: 'Corrigir' }).click();
  await page.getByLabel('O que aconteceu').fill('Texto corrigido.');
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  await expect(page.getByText('Texto corrigido.')).toBeVisible();
  await expect(page.getByRole('article').filter({ hasText: 'Texto com erro de digitação.' })).toContainText('Corrigido por registro posterior');
});
