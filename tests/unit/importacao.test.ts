import { describe, it, expect } from 'vitest';
import { analisarPlanilha, acharCabecalho } from '@/domain/importacao';

const CPF1 = '529.982.247-25';
const CPF2 = '111.444.777-35';
const CPF3 = '935.411.347-80';

describe('analisarPlanilha', () => {
  it('aceita cabeçalhos com acento e maiúsculas', () => {
    const r = analisarPlanilha([{ Nome: 'Ana Lima', CPF: CPF1, 'Função': 'Zelador', Posto: 'Aurora', 'Data de Nascimento': '05/03/1990' }], new Set());
    expect(r.erros).toEqual([]);
    expect(r.validas[0]).toMatchObject({ nome: 'Ana Lima', cpf: '52998224725', funcao: 'Zelador', posto: 'Aurora' });
    expect(r.validas[0].dataNascimento?.toISOString().slice(0, 10)).toBe('1990-03-05');
  });

  it('relata CPF repetido, já cadastrado, inválido e campos faltando; ignora linha vazia', () => {
    const r = analisarPlanilha(
      [
        { nome: 'A Um', cpf: CPF1, funcao: 'ASG' },
        { nome: 'A Dois', cpf: CPF1, funcao: 'ASG' },
        { nome: 'B Dois', cpf: CPF2, funcao: 'ASG' },
        { nome: 'C Três', cpf: '123.456.789-00', funcao: 'ASG' },
        { nome: '', cpf: '', funcao: '' },
        { nome: 'D Quatro', cpf: CPF3, funcao: '' },
      ],
      new Set(['11144477735']),
    );
    expect(r.validas.map((v) => v.nome)).toEqual(['A Um']);
    expect(r.erros).toEqual([
      { linha: 3, motivo: 'CPF repetido na planilha (já está na linha 2)' },
      { linha: 4, motivo: 'CPF já cadastrado no sistema' },
      { linha: 5, motivo: 'CPF inválido' },
      { linha: 7, motivo: 'Função não informada' },
    ]);
  });

  it('data de nascimento inválida vira erro', () => {
    const r = analisarPlanilha([{ nome: 'Ana Lima', cpf: CPF1, funcao: 'ASG', nascimento: '31/02/1990' }], new Set());
    expect(r.erros).toEqual([{ linha: 2, motivo: 'Data de nascimento inválida (use dd/mm/aaaa)' }]);
  });
});

describe('analisarPlanilha sem CPF (planilha de chamada)', () => {
  it('aceita linha sem CPF, com escala e situação', () => {
    const r = analisarPlanilha(
      [{ 'FUNCIONÁRIO': 'Ana  Lima ', POSTO: 'Aurora', 'FUN.': 'Recepcionista', Escala: '12x36 - diurno', TELEFONE: '(47) 99999-0000', 'Situação': 'Aviso prévio' }],
      new Set(),
    );
    expect(r.erros).toEqual([]);
    expect(r.validas[0]).toEqual({
      nome: 'Ana Lima', cpf: undefined, funcao: 'Recepcionista', posto: 'Aurora', escala: '12x36 - diurno',
      telefone: '(47) 99999-0000', situacao: 'Aviso prévio', endereco: undefined, dataNascimento: undefined,
    });
  });

  it('sem CPF, deduplica pelo nome (sem acento) e usa o número real da linha', () => {
    const r = analisarPlanilha(
      [
        { nome: 'Vicente Gomes', funcao: 'Monitor' },
        { nome: 'vicente gomes ', funcao: 'Monitor' },
        { nome: 'José Souza', funcao: 'Vigia' },
        { nome: 'Ana Lima', funcao: 'Vigia', cpf: '123' },
      ],
      new Set(),
      { nomesExistentes: new Set(['jose souza']), primeiraLinha: 3 },
    );
    expect(r.validas.map((v) => v.nome)).toEqual(['Vicente Gomes']);
    expect(r.erros).toEqual([
      { linha: 4, motivo: 'Nome repetido na planilha (já está na linha 3)' },
      { linha: 5, motivo: 'Já existe colaborador com este nome. Informe o CPF para diferenciar.' },
      { linha: 6, motivo: 'CPF inválido' },
    ]);
  });

  it('com CPF, homônimo de alguém já cadastrado é aceito', () => {
    const r = analisarPlanilha([{ nome: 'José Souza', funcao: 'Vigia', cpf: CPF1 }], new Set(), { nomesExistentes: new Set(['jose souza']) });
    expect(r.erros).toEqual([]);
  });
});

describe('acharCabecalho', () => {
  it('pula o título e acha o cabeçalho', () => {
    expect(acharCabecalho([['', ' CHAMADA - ATIVOS'], ['', 'FUNCIONÁRIO', 'POSTO', 'FUN.'], ['1', 'Ana', 'X', 'ZEL.']])).toBe(1);
    expect(acharCabecalho([['nome', 'cpf'], ['Ana', '1']])).toBe(0);
  });
});
