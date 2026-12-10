import { describe, it, expect } from 'vitest';
import { analisarPlanilha, acharCabecalho, lerSalario, type Existente } from '@/domain/importacao';

const existente = (e: Partial<Existente> & { nome: string }): Existente => ({
  id: e.nome, nomeBusca: e.nome.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase(), cpf: null, matricula: null,
  funcao: 'Vigia', posto: null, escala: null, situacao: 'Ativo', telefone: null, endereco: null, dataNascimento: null, admissao: null,
  salarioCentavos: null, rg: null, ctps: null, pis: null, clienteRegistro: null, ...e,
});

const CPF1 = '529.982.247-25';
const CPF2 = '111.444.777-35';
const CPF3 = '935.411.347-80';

describe('analisarPlanilha', () => {
  it('aceita cabeçalhos com acento e maiúsculas', () => {
    const r = analisarPlanilha([{ Nome: 'Ana Lima', CPF: CPF1, 'Função': 'Zelador', Posto: 'Aurora', 'Data de Nascimento': '05/03/1990' }]);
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
      [existente({ nome: 'B Dois', cpf: '11144477735', funcao: 'ASG' })],
    );
    expect(r.validas.map((v) => v.nome)).toEqual(['A Um']);
    expect(r.semAlteracao).toBe(1);
    expect(r.erros).toEqual([
      { linha: 3, motivo: 'CPF repetido na planilha (já está na linha 2)' },
      { linha: 5, motivo: 'CPF inválido' },
      { linha: 7, motivo: 'Função não informada' },
    ]);
  });

  it('data de nascimento inválida vira erro', () => {
    const r = analisarPlanilha([{ nome: 'Ana Lima', cpf: CPF1, funcao: 'ASG', nascimento: '31/02/1990' }]);
    expect(r.erros).toEqual([{ linha: 2, motivo: 'Data de nascimento inválida (use dd/mm/aaaa)' }]);
  });
});

describe('analisarPlanilha sem CPF (planilha de chamada)', () => {
  it('aceita linha sem CPF, com escala e situação', () => {
    const r = analisarPlanilha(
      [{ 'FUNCIONÁRIO': 'Ana  Lima ', POSTO: 'Aurora', 'FUN.': 'Recepcionista', Escala: '12x36 - diurno', TELEFONE: '(47) 99999-0000', 'Situação': 'Aviso prévio' }],
    );
    expect(r.erros).toEqual([]);
    expect(r.validas[0]).toEqual({
      nome: 'Ana Lima', cpf: undefined, matricula: undefined, funcao: 'Recepcionista', posto: 'Aurora', escala: '12x36 - diurno',
      telefone: '(47) 99999-0000', situacao: 'Aviso prévio', endereco: undefined,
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
      [existente({ nome: 'José Souza', cpf: '11144477735' })],
      { primeiraLinha: 3 },
    );
    expect(r.validas.map((v) => v.nome)).toEqual(['Vicente Gomes']);
    expect(r.erros).toEqual([
      { linha: 4, motivo: 'Nome repetido na planilha (já está na linha 3)' },
      { linha: 5, motivo: 'Já existe colaborador com este nome. Informe o CPF para diferenciar.' },
      { linha: 6, motivo: 'CPF inválido' },
    ]);
  });

  it('com CPF, homônimo de alguém já cadastrado com outro CPF é aceito como novo', () => {
    const r = analisarPlanilha([{ nome: 'José Souza', funcao: 'Vigia', cpf: CPF1 }], [existente({ nome: 'José Souza', cpf: '11144477735' })]);
    expect(r.erros).toEqual([]);
    expect(r.validas).toHaveLength(1);
  });
});

describe('analisarPlanilha atualizando quem já está cadastrado', () => {
  it('cadastro sem CPF vindo da chamada é completado pela planilha do RH, via "nome no sistema"', () => {
    const r = analisarPlanilha(
      [{
        COD: '776', NOME: 'ADAILTON MACHADO DA SILVA', 'Nome no sistema': 'Adailton M. da Silva', CPF: CPF1, 'FUNÇÃO': 'Zelador',
        ADMISSAO: '16/11/2026', 'DATA NASC': '12/08/1979', SALARIO: '1977.73', Escala: '',
      }],
      [existente({ nome: 'Adailton M. da Silva', funcao: 'Zelador', escala: '6x1 - diurno' })],
    );
    expect(r.erros).toEqual([]);
    expect(r.validas).toEqual([]);
    expect(r.atualizacoes).toHaveLength(1);
    const a = r.atualizacoes[0];
    expect(a).toMatchObject({ id: 'Adailton M. da Silva', nomeAtual: 'Adailton M. da Silva', campos: ['nome', 'CPF', 'matrícula', 'nascimento', 'admissão', 'salário'] });
    expect(a.dados).toMatchObject({ nome: 'ADAILTON MACHADO DA SILVA', cpf: '52998224725', matricula: '776' });
    expect(a.dados.admissao?.toISOString().slice(0, 10)).toBe('2026-11-16');
    expect(a.dados.salarioCentavos).toBe(197773);
    expect(a.dados).not.toHaveProperty('escala'); // vazio não apaga
  });

  it('acha pelo nome igual quando o cadastro ainda não tem CPF, e pela matrícula', () => {
    const r = analisarPlanilha(
      [
        { nome: 'Bruna Miranda', cpf: CPF1, funcao: 'ASG' },
        { matricula: '10', nome: 'Carla Souza Lima', funcao: 'Vigia', situacao: 'Afastado' },
      ],
      [existente({ nome: 'Bruna Miranda', funcao: 'ASG' }), existente({ nome: 'Carla Souza', matricula: '10' })],
    );
    expect(r.erros).toEqual([]);
    expect(r.atualizacoes.map((a) => [a.nomeAtual, a.campos])).toEqual([
      ['Bruna Miranda', ['CPF']],
      ['Carla Souza', ['nome', 'situação']],
    ]);
  });

  it('"nome no sistema" que não existe (banco ainda vazio) vira cadastro novo', () => {
    const r = analisarPlanilha([{ nome: 'Ana Lima', 'nome no sistema': 'Ana L.', cpf: CPF1, funcao: 'ASG' }], []);
    expect(r.erros).toEqual([]);
    expect(r.validas.map((v) => v.nome)).toEqual(['Ana Lima']);
  });

  it('recusa matrícula de outro CPF e duas linhas no mesmo cadastro', () => {
    const r = analisarPlanilha(
      [
        { nome: 'Ana Lima', funcao: 'ASG' },
        { nome: 'Bia Souza', matricula: '7', cpf: CPF2, funcao: 'ASG' },
        { nome: 'Caio Reis', cpf: CPF3, funcao: 'Vigia' },
        { nome: 'Caio Reis Filho', 'nome no sistema': 'Caio Reis', cpf: '714.602.380-01', funcao: 'Vigia' },
      ],
      [existente({ nome: 'Outra', matricula: '7', cpf: '39053344705' }), existente({ nome: 'Caio Reis' })],
    );
    expect(r.erros).toEqual([
      { linha: 3, motivo: 'A matrícula pertence a outro CPF já cadastrado' },
      { linha: 5, motivo: 'Esta linha e a linha 4 apontam para o mesmo cadastro' },
    ]);
  });
});

describe('documentos e salário', () => {
  it('lê salário em formato brasileiro ou com ponto e guarda RG, CTPS, PIS e cliente', () => {
    expect(lerSalario('1.977,73')).toBe(197773);
    expect(lerSalario('R$ 2.500,00')).toBe(250000);
    expect(lerSalario('1977.73')).toBe(197773);
    expect(lerSalario('9.18')).toBe(918);
    expect(lerSalario('abc')).toBeNull();
    const r = analisarPlanilha([{ nome: 'Ana Lima', funcao: 'Vigia', 'Salário': '2.020,33', RG: ' 302622 -SSP-SC ', CTPS: '1679497 4991 SC', PIS: '106.40607.02.8', 'Cliente no registro': 'Tradestar' }]);
    expect(r.validas[0]).toMatchObject({ salarioCentavos: 202033, rg: '302622 -SSP-SC', ctps: '1679497 4991 SC', pis: '106.40607.02.8', clienteRegistro: 'Tradestar' });
    expect(analisarPlanilha([{ nome: 'Ana Lima', funcao: 'Vigia', salario: 'mil' }]).erros).toEqual([{ linha: 2, motivo: 'Salário inválido' }]);
  });
});

describe('acharCabecalho', () => {
  it('pula o título e acha o cabeçalho', () => {
    expect(acharCabecalho([['', ' CHAMADA - ATIVOS'], ['', 'FUNCIONÁRIO', 'POSTO', 'FUN.'], ['1', 'Ana', 'X', 'ZEL.']])).toBe(1);
    expect(acharCabecalho([['nome', 'cpf'], ['Ana', '1']])).toBe(0);
  });
});
