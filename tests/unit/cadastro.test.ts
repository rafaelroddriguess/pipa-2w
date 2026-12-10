import { describe, it, expect } from 'vitest';
import { EdicaoCadastro, compararCadastro, textoDaMudanca } from '@/domain/cadastro';

const base = {
  nome: 'Ana Lima', funcao: 'Vigia', posto: 'Aurora', escala: '12x36', situacao: 'Ativo', matricula: '10', cpf: '52998224725',
  telefone: null, endereco: null, dataNascimento: new Date(Date.UTC(1990, 2, 5)), admissao: null,
};
const form = (m: Record<string, string> = {}) => ({
  nome: 'Ana Lima', funcao: 'Vigia', posto: 'Aurora', escala: '12x36', situacao: 'Ativo', matricula: '10', cpf: '529.982.247-25',
  telefone: '', endereco: '', dataNascimento: '1990-03-05', admissao: '', ...m,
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
