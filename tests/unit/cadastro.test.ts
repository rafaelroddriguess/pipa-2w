import { describe, it, expect } from 'vitest';
import { EdicaoCadastro, anosCompletos, compararCadastro, formatarSalario, tempoDeCasa, textoDaMudanca } from '@/domain/cadastro';

const base = {
  nome: 'Ana Lima', funcao: 'Vigia', posto: 'Aurora', escala: '12x36', situacao: 'Ativo', matricula: '10', cpf: '52998224725',
  telefone: null, endereco: null, dataNascimento: new Date(Date.UTC(1990, 2, 5)), admissao: null,
  salarioCentavos: 202033, rg: null, ctps: null, pis: null, clienteRegistro: null,
};
const form = (m: Record<string, string> = {}) => ({
  nome: 'Ana Lima', funcao: 'Vigia', posto: 'Aurora', escala: '12x36', situacao: 'Ativo', matricula: '10', cpf: '529.982.247-25',
  telefone: '', endereco: '', dataNascimento: '1990-03-05', admissao: '', salarioCentavos: '2.020,33', rg: '', ctps: '', pis: '', clienteRegistro: '', ...m,
});

describe('edição de cadastro', () => {
  it('sem mudança, nada muda (CPF formatado e vazios contam como iguais)', () => {
    const m = compararCadastro(base, EdicaoCadastro.parse(form()));
    expect(m.operacionais).toEqual([]);
    expect(m.pessoais).toEqual([]);
  });

  it('desligamento e troca de posto vão para o prontuário; dado pessoal só pelo nome do campo', () => {
    const m = compararCadastro(base, EdicaoCadastro.parse(form({ situacao: 'Desligado', posto: 'Central', telefone: '(47) 99999-0000' })));
    expect(m.operacionais).toEqual(['Posto: Aurora → Central', 'Situação: Ativo → Desligado']);
    expect(m.camposPessoais).toEqual(['Telefone']);
    expect(textoDaMudanca(m, 'Pedido de demissão')).toBe(
      'Cadastro atualizado.\nPosto: Aurora → Central\nSituação: Ativo → Desligado\nDados pessoais atualizados: Telefone.\nMotivo: Pedido de demissão',
    );
    expect(textoDaMudanca(m, '')).not.toContain('99999');
  });

  it('valida CPF, situação e data', () => {
    expect(EdicaoCadastro.safeParse(form({ cpf: '123' })).error?.issues[0].message).toBe('CPF inválido.');
    expect(EdicaoCadastro.safeParse(form({ situacao: 'Férias' })).success).toBe(false);
    expect(EdicaoCadastro.safeParse(form({ admissao: '2026-02-30' })).error?.issues[0].message).toBe('Data inválida.');
  });
});

describe('ficha do prontuário', () => {
  const d = (a: number, m: number, dia: number) => new Date(Date.UTC(a, m - 1, dia));
  it('idade, tempo de casa e salário', () => {
    expect(anosCompletos(d(2005, 6, 12), d(2026, 12, 10))).toBe(21);
    expect(anosCompletos(d(2005, 12, 11), d(2026, 12, 10))).toBe(20);
    expect(tempoDeCasa(d(2026, 9, 14), d(2026, 12, 10))).toBe('2 meses');
    expect(tempoDeCasa(d(2018, 11, 14), d(2026, 12, 10))).toBe('8 anos');
    expect(tempoDeCasa(d(2024, 3, 11), d(2026, 12, 10))).toBe('2 anos e 8 meses');
    expect(tempoDeCasa(d(2026, 12, 7), d(2026, 12, 10))).toBe('3 dias');
    expect(formatarSalario(197773).replace(/\s/g, ' ')).toBe('R$ 1.977,73');
  });

  it('salário alterado conta como dado pessoal, sem valor na linha do tempo', () => {
    const m = compararCadastro(base, EdicaoCadastro.parse(form({ salarioCentavos: '2.100,00' })));
    expect(m.operacionais).toEqual([]);
    expect(m.camposPessoais).toEqual(['Salário']);
    expect(textoDaMudanca(m, '')).not.toContain('2.100');
  });
});
