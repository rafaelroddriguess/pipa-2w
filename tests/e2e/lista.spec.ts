import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { entrar, sairDaConta } from './apoio';

const db = new PrismaClient();
test.afterAll(() => db.$disconnect());

test('tela inicial mostra o quadro, não a lista; a busca sem acento lista', async ({ page }) => {
  // outros testes (importação) podem ter adicionado colaboradores; o seed garante ao menos 90
  const total = await db.colaborador.count();
  expect(total).toBeGreaterThanOrEqual(90);
  await entrar(page, 'fiscal@teste.local');
  await expect(page.getByRole('list', { name: 'Colaboradores' })).toHaveCount(0);
  const ativos = await db.colaborador.count({ where: { NOT: { situacao: 'Desligado' } } });
  await expect(page.getByTestId('q-total')).toContainText(String(ativos));
  const aniversariante = await db.colaborador.findFirstOrThrow({ where: { codigo: 'COL-2027-0001' } });
  await expect(page.getByTestId('aniversariantes-hoje')).toContainText(aniversariante.nome);
  await expect(page.getByTestId('afastados')).toContainText('(1)');
  await expect(page.getByTestId('aviso')).toContainText('(1)');
  await expect(page.getByTestId('experiencia')).toHaveCount(0); // fiscal não vê prazos de experiência
  const jose = await db.colaborador.findFirstOrThrow({ where: { nome: { startsWith: 'José' } } });
  await page.getByLabel('Buscar colaborador').fill('jose');
  await page.getByLabel('Buscar colaborador').press('Enter');
  await expect(page.getByRole('link', { name: new RegExp(jose.nome) })).toBeVisible();
});

test('busca por CPF só funciona para RH e gestão', async ({ page }) => {
  const c = await db.colaborador.findFirstOrThrow({ where: { codigo: 'COL-2027-0005' } });
  await entrar(page, 'fiscal@teste.local');
  await page.goto(`/colaboradores?q=${c.cpf}`);
  await expect(page.getByTestId('total')).toHaveText('0 colaboradores');
  await expect(page.getByText(/CPF \d{3}\./)).toHaveCount(0);

  await sairDaConta(page);
  await entrar(page, 'rh@teste.local');
  await page.goto(`/colaboradores?q=${c.cpf}`);
  await expect(page.getByTestId('total')).toHaveText('1 colaborador');
  await expect(page.getByRole('link', { name: new RegExp(c.nome) })).toBeVisible();
});

test('RH vê os vencimentos de experiência e abre o prontuário pelo quadro', async ({ page }) => {
  const exp = await db.colaborador.findFirstOrThrow({ where: { codigo: 'COL-2027-0003' } });
  await entrar(page, 'rh@teste.local');
  await expect(page.getByTestId('experiencia')).toContainText(exp.nome);
  await page.getByTestId('experiencia').getByRole('link', { name: exp.nome }).click();
  await expect(page.getByRole('heading', { name: exp.nome })).toBeVisible();
});

test('busca por código e por posto', async ({ page }) => {
  await entrar(page, 'gestao@teste.local');
  await page.goto('/colaboradores?q=col-2027-0042');
  await expect(page.getByTestId('total')).toHaveText('1 colaborador');
  await page.goto('/colaboradores?q=Aurora');
  const aurora = await db.colaborador.count({ where: { posto: { contains: 'Aurora', mode: 'insensitive' } } });
  await expect(page.getByTestId('total')).toHaveText(`${aurora} colaboradores`);
});
