import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '@/data/db';
import { criarRegistro, prontuario } from '@/data/registros';

let fiscal: { id: string; perfil: 'FISCAL' };
let rh: { id: string; perfil: 'RH' };
let colaboradorId: string;
const agora = () => new Date(Date.now() - 60_000);

beforeAll(async () => {
  const sufixo = randomUUID().slice(0, 8);
  const f = await db.usuario.create({ data: { nome: 'F', email: `f-${sufixo}@t`, senhaHash: 'x', perfil: 'FISCAL' } });
  const r = await db.usuario.create({ data: { nome: 'R', email: `r-${sufixo}@t`, senhaHash: 'x', perfil: 'RH' } });
  fiscal = { id: f.id, perfil: 'FISCAL' };
  rh = { id: r.id, perfil: 'RH' };
  const c = await db.colaborador.create({
    data: { codigo: `COL-1999-${sufixo.slice(0, 4)}`, nome: 'Teste Unitário', nomeBusca: 'teste unitario', cpf: sufixo + '000', funcao: 'Zelador' },
  });
  colaboradorId = c.id;
});
afterAll(() => db.$disconnect());

describe('criarRegistro', () => {
  it('fiscal não cria atestado', async () => {
    await expect(criarRegistro(fiscal, { colaboradorId, tipo: 'ATESTADO', dataFato: agora(), texto: 'Atestado 2 dias' }))
      .rejects.toMatchObject({ codigo: 'SEM_PERMISSAO' });
  });

  it('texto vazio é recusado', async () => {
    await expect(criarRegistro(fiscal, { colaboradorId, tipo: 'OCORRENCIA', dataFato: agora(), texto: '  ' }))
      .rejects.toMatchObject({ codigo: 'DADOS_INVALIDOS' });
  });

  it('data no futuro é recusada', async () => {
    await expect(criarRegistro(fiscal, { colaboradorId, tipo: 'OCORRENCIA', dataFato: new Date(Date.now() + 3600_000), texto: 'Atraso' }))
      .rejects.toMatchObject({ codigo: 'DADOS_INVALIDOS' });
  });

  it('anexo grande ou que não é foto/PDF é recusado', async () => {
    const grande = new File([new Uint8Array(11 * 1024 * 1024)], 'foto.jpg', { type: 'image/jpeg' });
    const exe = new File(['MZ'], 'virus.exe', { type: 'application/x-msdownload' });
    const base = { colaboradorId, tipo: 'OCORRENCIA' as const, dataFato: agora(), texto: 'Sem uniforme' };
    await expect(criarRegistro(fiscal, base, [grande])).rejects.toMatchObject({ codigo: 'ANEXO_INVALIDO' });
    await expect(criarRegistro(fiscal, base, [exe])).rejects.toMatchObject({ codigo: 'ANEXO_INVALIDO' });
  });

  it('correção mantém o original intacto e marcado', async () => {
    const original = await criarRegistro(fiscal, { colaboradorId, tipo: 'OCORRENCIA', dataFato: agora(), texto: 'Texto com erro' });
    const corr = await criarRegistro(fiscal, { colaboradorId, tipo: 'OCORRENCIA', dataFato: agora(), texto: 'Texto correto', corrigeId: original.id });
    const o = await db.registro.findUniqueOrThrow({ where: { id: original.id } });
    expect(o.texto).toBe('Texto com erro');
    expect(o.corrigido).toBe(true);
    expect(corr.corrigeId).toBe(original.id);
    await expect(criarRegistro(rh, { colaboradorId, tipo: 'OCORRENCIA', dataFato: agora(), texto: 'Outra', corrigeId: original.id }))
      .rejects.toMatchObject({ codigo: 'JA_CORRIGIDO' });
  });

  it('o banco impede apagar ou alterar registros', async () => {
    const r = await criarRegistro(fiscal, { colaboradorId, tipo: 'ANOTACAO', dataFato: agora(), texto: 'Não pode sumir' });
    await expect(db.registro.delete({ where: { id: r.id } })).rejects.toThrow();
    await expect(db.registro.update({ where: { id: r.id }, data: { texto: 'mudou' } })).rejects.toThrow();
  });

  it('advertência sem assinatura nem testemunhas é recusada', async () => {
    await expect(criarRegistro(fiscal, { colaboradorId, tipo: 'ADVERTENCIA', dataFato: agora(), texto: 'Advertido por atraso' }))
      .rejects.toMatchObject({ codigo: 'ASSINATURA' });
    const ok = await criarRegistro(fiscal, { colaboradorId, tipo: 'ADVERTENCIA', dataFato: agora(), texto: 'Advertido por atraso', assinatura: 'data:image/png;base64,iVBORw0KGgo' });
    expect(ok.assinaturaColaborador).toContain('data:image/png');
  });

  it('fiscal vê atestado como restrito e sem CPF', async () => {
    await criarRegistro(rh, { colaboradorId, tipo: 'ATESTADO', dataFato: agora(), texto: 'CID confidencial' });
    const p = (await prontuario(fiscal, colaboradorId))!;
    const at = p.registros.find((x) => x.tipo === 'ATESTADO')!;
    expect(at.restrito).toBe(true);
    expect(at.texto).toBe('');
    expect(p.colaborador.cpf).toBeNull();
    const pr = (await prontuario(rh, colaboradorId))!;
    expect(pr.registros.find((x) => x.tipo === 'ATESTADO')!.texto).toBe('CID confidencial');
  });
});
