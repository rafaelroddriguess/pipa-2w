import { describe, expect, it } from 'vitest';
import {
  CadastroCliente, chavePosto, cnpjValido, formatarCnpj, montarQuadroClientes, podeCriarRegistroCliente,
  podeEditarCliente, podeVerComercial, sugerirRazaoSocial, tiposClienteCriaveis,
} from '@/domain/clientes';

const vazio = {
  nome: 'Residencial Toscana', razaoSocial: '', cnpj: '', endereco: '', contatoNome: '', contatoTelefone: '', contatoEmail: '',
  situacao: 'Ativo', efetivoContratado: '', inicioContrato: '', fimContrato: '', proximoReajuste: '', valorMensalCentavos: '',
};

describe('permissões de clientes', () => {
  it('só a gestão vê e registra assuntos comerciais e edita o cadastro', () => {
    expect(podeVerComercial('GESTAO')).toBe(true);
    expect(podeVerComercial('RH')).toBe(false);
    expect(podeVerComercial('FISCAL')).toBe(false);
    expect(podeEditarCliente('RH')).toBe(false);
    expect(podeCriarRegistroCliente('FISCAL', 'CONTRATO')).toBe(false);
    expect(podeCriarRegistroCliente('FISCAL', 'RECLAMACAO')).toBe(true);
    expect(tiposClienteCriaveis('RH')).toEqual(['ANOTACAO', 'VISITA', 'RECLAMACAO', 'ELOGIO']);
    expect(tiposClienteCriaveis('GESTAO')).toHaveLength(8);
  });
});

describe('CNPJ', () => {
  it('valida dígitos verificadores e formata', () => {
    expect(cnpjValido('11.222.333/0001-81')).toBe(true);
    expect(cnpjValido('11.222.333/0001-82')).toBe(false);
    expect(cnpjValido('00000000000000')).toBe(false);
    expect(formatarCnpj('11222333000181')).toBe('11.222.333/0001-81');
  });
});

describe('cadastro do cliente', () => {
  it('aceita só o nome e converte valores', () => {
    const r = CadastroCliente.parse({ ...vazio, cnpj: '11.222.333/0001-81', valorMensalCentavos: 'R$ 12.500,00', efetivoContratado: '8', fimContrato: '2027-06-30', postos: ['Toscana'] });
    expect(r.cnpj).toBe('11222333000181');
    expect(r.valorMensalCentavos).toBe(1_250_000);
    expect(r.efetivoContratado).toBe(8);
    expect(r.fimContrato?.toISOString()).toBe('2027-06-30T00:00:00.000Z');
    expect(r.razaoSocial).toBeNull();
  });
  it('recusa CNPJ inválido, efetivo quebrado e fim antes do início', () => {
    expect(CadastroCliente.safeParse({ ...vazio, cnpj: '123' }).error?.issues[0].message).toBe('CNPJ inválido.');
    expect(CadastroCliente.safeParse({ ...vazio, efetivoContratado: '2,5' }).success).toBe(false);
    expect(CadastroCliente.safeParse({ ...vazio, inicioContrato: '2027-01-01', fimContrato: '2026-01-01' }).error?.issues[0].message)
      .toBe('O fim do contrato não pode ser antes do início.');
  });
});

describe('quadro de clientes', () => {
  const hoje = new Date(Date.UTC(2026, 11, 11));
  const dia = (n: number) => new Date(hoje.getTime() + n * 86_400_000);
  const clientes = [
    { id: 'a', nome: 'Toscana', situacao: 'Ativo', fimContrato: dia(20), proximoReajuste: dia(90), efetivoContratado: 4, postos: ['Toscana', 'Toscana II'] },
    { id: 'b', nome: 'Tulipa', situacao: 'Ativo', fimContrato: dia(200), proximoReajuste: dia(-2), efetivoContratado: 1, postos: ['Tulipa'] },
    { id: 'c', nome: 'Antigo', situacao: 'Encerrado', fimContrato: dia(1), proximoReajuste: null, efetivoContratado: 5, postos: [] },
  ];
  const colaboradores = [
    { posto: 'Toscana', situacao: 'Ativo' },
    { posto: ' toscana ii', situacao: 'Afastado' },
    { posto: 'TOSCANA', situacao: 'Desligado' },
    { posto: 'Tulipa', situacao: 'Ativo' },
    { posto: 'Base', situacao: 'Ativo' },
    { posto: 'Base', situacao: 'Ativo' },
    { posto: null, situacao: 'Ativo' },
  ];
  const q = montarQuadroClientes(clientes, colaboradores, hoje);

  it('conta a equipe pelo posto, sem desligados e sem diferença de maiúsculas', () => {
    expect(q.equipe.get('a')).toBe(2);
    expect(q.equipe.get('b')).toBe(1);
    expect(q.pessoasAlocadas).toBe(3);
    expect(q.ativos).toBe(2);
  });
  it('aponta contratos, reajustes, efetivo incompleto e postos sem cliente', () => {
    expect(q.contratosVencendo.map((c) => c.id)).toEqual(['a']);
    expect(q.reajustes).toEqual([{ id: 'b', nome: 'Tulipa', data: dia(-2), dias: -2 }]);
    expect(q.efetivoIncompleto).toEqual([{ id: 'a', nome: 'Toscana', contratado: 4, alocados: 2 }]);
    expect(q.postosSemCliente).toEqual([{ nome: 'Base', pessoas: 2 }]);
  });
  it('chave de posto ignora acento, caixa e espaços', () => {
    expect(chavePosto('  Manacá   Sul ')).toBe('manaca sul');
  });
});

describe('sugestão de razão social', () => {
  it('usa o cliente do registro mais comum, ignorando a própria 2W e o código no fim', () => {
    expect(sugerirRazaoSocial([
      'WILLER E WELBERTH SERVICOS E COMERCIO LTDA 0174',
      'WILLER E WELBERTH SERVICOS E COMERCIO LTDA 0174',
      'RESIDENCIAL TOSCANA I',
      'EDIFICIO RESIDENCIAL TOSCANA 0183',
      'EDIFICIO RESIDENCIAL TOSCANA 0183',
    ])).toBe('EDIFICIO RESIDENCIAL TOSCANA');
    expect(sugerirRazaoSocial(['SAN THIAGO RESIDENCIAL0142'])).toBe('SAN THIAGO RESIDENCIAL');
    expect(sugerirRazaoSocial(['WILLER E WELBERTH SERVICOS E COMERCIO LTDA 0174', null])).toBeNull();
  });
});
