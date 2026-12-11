import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'node:crypto';
import { db } from '@/data/db';
import { criarRegistroCliente, fichaCliente, salvarCliente } from '@/data/clientes';

const sufixo = randomUUID().slice(0, 8);
let gestao: { id: string; perfil: 'GESTAO' };
let fiscal: { id: string; perfil: 'FISCAL' };
let rh: { id: string; perfil: 'RH' };
const base = {
  razaoSocial: '', cnpj: '', endereco: '', contatoNome: '', contatoTelefone: '', contatoEmail: '', situacao: 'Ativo',
  efetivoContratado: '', inicioContrato: '', fimContrato: '', proximoReajuste: '', valorMensalCentavos: '',
};

beforeAll(async () => {
  const mk = (perfil: 'GESTAO' | 'FISCAL' | 'RH') =>
    db.usuario.create({ data: { nome: perfil, email: `${perfil}-${sufixo}@t`, senhaHash: 'x', perfil } });
  gestao = { id: (await mk('GESTAO')).id, perfil: 'GESTAO' };
  fiscal = { id: (await mk('FISCAL')).id, perfil: 'FISCAL' };
  rh = { id: (await mk('RH')).id, perfil: 'RH' };
  await db.colaborador.create({
    data: { codigo: `COL-1998-${sufixo.slice(0, 4)}`, nome: 'Pessoa Posto', nomeBusca: 'pessoa posto', funcao: 'Vigia', posto: `Posto ${sufixo}`, salarioCentavos: 200000 },
  });
});
afterAll(() => db.$disconnect());

describe('clientes no banco', () => {
  it('só a gestão cadastra; um posto não pertence a dois clientes', async () => {
    await expect(salvarCliente(rh, null, { ...base, nome: 'X' })).rejects.toMatchObject({ codigo: 'SEM_PERMISSAO' });
    const a = await salvarCliente(gestao, null, { ...base, nome: `Cliente A ${sufixo}`, valorMensalCentavos: '1000,00', postos: [`posto ${sufixo}`] });
    await expect(salvarCliente(gestao, null, { ...base, nome: `Cliente B ${sufixo}`, postos: [`POSTO ${sufixo}`] }))
      .rejects.toThrow(/já pertence a Cliente A/);

    const f = await fichaCliente(fiscal, a.id);
    expect(f!.equipe.map((p) => p.nome)).toEqual(['Pessoa Posto']);
    expect(f!.cliente.valorMensalCentavos).toBeNull();
    expect(f!.equipe[0]).not.toHaveProperty('salarioCentavos');
    const g = await fichaCliente(gestao, a.id);
    expect(g!.cliente.valorMensalCentavos).toBe(100000);
  });

  it('fiscal registra reclamação mas não vê nem cria contrato; registros são imutáveis', async () => {
    const c = await salvarCliente(gestao, null, { ...base, nome: `Cliente C ${sufixo}` });
    const agora = new Date(Date.now() - 60_000);
    await expect(criarRegistroCliente(fiscal, { clienteId: c.id, tipo: 'CONTRATO', dataFato: agora, texto: 'Contrato novo' }))
      .rejects.toMatchObject({ codigo: 'SEM_PERMISSAO' });
    await criarRegistroCliente(gestao, { clienteId: c.id, tipo: 'CONTRATO', dataFato: agora, texto: 'Contrato de 12 meses' });
    const r = await criarRegistroCliente(fiscal, { clienteId: c.id, tipo: 'RECLAMACAO', dataFato: agora, texto: 'Portaria sem atendente' });

    const f = await fichaCliente(fiscal, c.id);
    expect(f!.registros.map((x) => x.tipo)).toEqual(['RECLAMACAO']);
    expect(f!.ocultos).toBe(1);

    await expect(db.registroCliente.update({ where: { id: r.id }, data: { texto: 'outro' } })).rejects.toThrow();
    await expect(db.registroCliente.delete({ where: { id: r.id } })).rejects.toThrow();

    const corr = await criarRegistroCliente(fiscal, { clienteId: c.id, tipo: 'RECLAMACAO', dataFato: agora, texto: 'Portaria sem atendente às 14h', corrigeId: r.id });
    expect((await db.registroCliente.findUnique({ where: { id: r.id } }))!.corrigido).toBe(true);
    expect(corr.corrigeId).toBe(r.id);
  });
});
