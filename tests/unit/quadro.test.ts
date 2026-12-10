import { describe, it, expect } from 'vitest';
import { montarQuadro, hojeCivil, type ParaQuadro } from '@/domain/quadro';

const civil = (a: number, m: number, d: number) => new Date(Date.UTC(a, m - 1, d));
const c = (nome: string, e: Partial<ParaQuadro> = {}): ParaQuadro => ({
  id: nome, nome, posto: 'Aurora', situacao: 'Ativo', dataNascimento: null, admissao: null, ...e,
});
// 10/12/2026 às 22h em Brasília = 11/12 01h UTC: "hoje" ainda é dia 10
const AGORA = new Date('2026-12-11T01:00:00Z');

describe('montarQuadro', () => {
  it('"hoje" segue o fuso de Brasília', () => {
    expect(hojeCivil(AGORA).toISOString().slice(0, 10)).toBe('2026-12-10');
  });

  it('aniversariantes de hoje e dos próximos 7 dias, sem desligados', () => {
    const q = montarQuadro([
      c('Bia', { dataNascimento: civil(1990, 12, 10) }),
      c('Ana', { dataNascimento: civil(1985, 12, 10) }),
      c('Caio', { dataNascimento: civil(2000, 12, 17) }),
      c('Davi', { dataNascimento: civil(2000, 12, 18) }),
      c('Edu', { dataNascimento: civil(2000, 12, 9) }),
      c('Fábio', { dataNascimento: civil(1970, 12, 10), situacao: 'Desligado' }),
    ], AGORA);
    expect(q.aniversariantesHoje.map((x) => x.nome)).toEqual(['Ana', 'Bia']);
    expect(q.aniversariantesSemana.map((x) => [x.nome, x.emDias])).toEqual([['Caio', 7]]);
    expect(q.total).toBe(5);
  });

  it('aniversário na virada do ano', () => {
    const q = montarQuadro([c('Gil', { dataNascimento: civil(1990, 1, 2) })], new Date('2026-12-29T15:00:00Z'));
    expect(q.aniversariantesSemana.map((x) => x.emDias)).toEqual([4]);
  });

  it('experiência: vencimentos de 45 e 90 dias, ordenados pelo próximo', () => {
    const q = montarQuadro([
      c('Novo', { admissao: civil(2026, 12, 1) }),
      c('Meio', { admissao: civil(2026, 10, 1) }),
      c('Antigo', { admissao: civil(2026, 1, 5) }),
      c('Futuro', { admissao: civil(2026, 12, 20) }),
    ], AGORA);
    expect(q.experiencia.map((x) => [x.nome, x.fim45.toISOString().slice(0, 10), x.fim90.toISOString().slice(0, 10), x.diasParaVencer])).toEqual([
      ['Meio', '2026-11-14', '2026-12-29', 19],
      ['Novo', '2027-01-14', '2027-02-28', 35],
    ]);
    expect(q.admitidos30dias).toBe(1);
  });

  it('afastados e aviso prévio pela situação, sem depender de acento ou maiúscula', () => {
    const q = montarQuadro([
      c('Ana', { situacao: 'Afastado' }), c('Bia', { situacao: 'AVISO PRÉVIO' }), c('Caio', { posto: null }),
    ], AGORA);
    expect(q.afastados.map((x) => x.nome)).toEqual(['Ana']);
    expect(q.avisoPrevio.map((x) => x.nome)).toEqual(['Bia']);
    expect(q.semPosto).toBe(1);
  });
});
