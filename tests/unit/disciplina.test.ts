import { describe, it, expect } from 'vitest';
import { historicoDisciplinar, proximoPassoSugerido, validarAssinaturas, textoModeloAdvertencia } from '@/domain/disciplina';

const r = (tipo: string, dia: number, corrigido = false) => ({ tipo, dataFato: new Date(2026, 10, dia), corrigido }) as never;
const PNG = 'data:image/png;base64,AAAA';

describe('histórico disciplinar', () => {
  it('conta ocorrências, advertências e suspensões, ignorando corrigidos', () => {
    const h = historicoDisciplinar([r('OCORRENCIA', 1), r('ADVERTENCIA', 3), r('ADVERTENCIA', 4, true), r('ELOGIO', 5)]);
    expect(h).toMatchObject({ ocorrencias: 1, advertencias: 1, suspensoes: 0 });
    expect(h.ultimo?.tipo).toBe('ADVERTENCIA');
  });

  it('sugere o próximo passo', () => {
    expect(proximoPassoSugerido({ ocorrencias: 0, advertencias: 0, suspensoes: 0 })).toBe('ORIENTACAO');
    expect(proximoPassoSugerido({ ocorrencias: 1, advertencias: 0, suspensoes: 0 })).toBe('ADVERTENCIA');
    expect(proximoPassoSugerido({ ocorrencias: 2, advertencias: 1, suspensoes: 0 })).toBe('SUSPENSAO');
    expect(proximoPassoSugerido({ ocorrencias: 0, advertencias: 2, suspensoes: 1 })).toBe('AVALIAR_RH');
  });
});

describe('assinaturas', () => {
  it('exige assinatura do colaborador ou recusa', () => {
    expect(validarAssinaturas({ recusouAssinar: false })).toMatch(/assinatura/i);
    expect(validarAssinaturas({ recusouAssinar: false, assinatura: PNG })).toBeNull();
  });
  it('recusa exige 2 testemunhas com nome e assinatura', () => {
    expect(validarAssinaturas({ recusouAssinar: true, testemunhas: [{ nome: 'Ana Lima', assinatura: PNG }] })).toMatch(/2 testemunhas/);
    expect(validarAssinaturas({ recusouAssinar: true, testemunhas: [{ nome: 'Ana Lima', assinatura: PNG }, { nome: 'Rui Dias', assinatura: '' }] })).toMatch(/2 testemunhas/);
    expect(validarAssinaturas({ recusouAssinar: true, testemunhas: [{ nome: 'Ana Lima', assinatura: PNG }, { nome: 'Rui Dias', assinatura: PNG }] })).toBeNull();
  });
});

it('modelo de advertência preenche os dados', () => {
  const t = textoModeloAdvertencia({ nome: 'Francisco Lima', codigo: 'COL-2027-0042', posto: 'Condomínio Aurora', data: '01/12/2026 07:10' });
  expect(t).toContain('Francisco Lima, código COL-2027-0042');
  expect(t).toContain('ocorrido em 01/12/2026 07:10, no posto Condomínio Aurora');
});
