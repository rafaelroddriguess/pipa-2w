import { test, expect, type Page, type Locator } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { entrar } from './apoio';

const db = new PrismaClient();
test.afterAll(() => db.$disconnect());

async function assinar(page: Page, canvas: Locator) {
  const b = (await canvas.boundingBox())!;
  await page.mouse.move(b.x + 20, b.y + 60);
  await page.mouse.down();
  await page.mouse.move(b.x + 80, b.y + 30, { steps: 5 });
  await page.mouse.move(b.x + 140, b.y + 80, { steps: 5 });
  await page.mouse.up();
}

async function colaboradorLimpo(codigo: string) {
  const c = await db.colaborador.findFirstOrThrow({ where: { codigo } });
  return c;
}

test('mostra o histórico e exige assinatura', async ({ page }) => {
  const c = await colaboradorLimpo('COL-2027-0020');
  const autor = await db.usuario.findUniqueOrThrow({ where: { email: 'rh@teste.local' } });
  const antes = await db.registro.count({ where: { colaboradorId: c.id, tipo: 'ADVERTENCIA', corrigido: false } });
  await db.registro.create({
    data: { colaboradorId: c.id, autorId: autor.id, tipo: 'ADVERTENCIA', dataFato: new Date(Date.now() - 86400000 * 10), texto: 'Advertência anterior', assinaturaColaborador: 'data:image/png;base64,AAAA' },
  });
  await entrar(page, 'fiscal@teste.local');
  await page.goto(`/colaboradores/${c.id}/novo?tipo=ADVERTENCIA`);
  const hist = page.getByRole('region', { name: 'Histórico disciplinar' });
  await expect(hist).toContainText(`${antes + 1} advertência`);
  await expect(hist).toContainText('Sugestão: Suspensão');

  await page.getByRole('button', { name: 'Usar modelo de texto' }).click();
  await expect(page.getByLabel('O que aconteceu')).toHaveValue(new RegExp(`${c.nome}, código ${c.codigo}`));
  await page.getByLabel('O que aconteceu').fill('Advertido por estar sem uniforme no posto, reincidência.');
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  await expect(page.locator('.erro')).toContainText('Colete a assinatura');

  await assinar(page, page.getByLabel('Assinatura do colaborador'));
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  const art = page.getByRole('article').first();
  await expect(art).toContainText('reincidência');
  await expect(art.getByRole('img', { name: 'Assinatura do colaborador' })).toBeVisible();
});

test('recusa de assinatura exige 2 testemunhas', async ({ page }) => {
  const c = await colaboradorLimpo('COL-2027-0021');
  await entrar(page, 'fiscal@teste.local');
  await page.goto(`/colaboradores/${c.id}/novo?tipo=ADVERTENCIA`);
  await page.getByLabel('O que aconteceu').fill('Advertido por dormir no posto durante o turno da noite.');
  await page.getByLabel('O colaborador se recusou a assinar').check();
  await page.getByLabel('Nome da testemunha 1').fill('Carlos Mendes');
  await assinar(page, page.getByLabel('Assinatura da testemunha 1'));
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  await expect(page.locator('.erro')).toContainText('2 testemunhas');

  await page.getByLabel('Nome da testemunha 2').fill('Beatriz Nunes');
  await assinar(page, page.getByLabel('Assinatura da testemunha 2'));
  await page.getByRole('button', { name: 'Salvar no prontuário' }).click();
  const art = page.getByRole('article').first();
  await expect(art).toContainText('dormir no posto');
  await expect(art).toContainText('recusou-se a assinar');
  await expect(art).toContainText('Testemunha: Carlos Mendes');
  await expect(art).toContainText('Testemunha: Beatriz Nunes');
});
