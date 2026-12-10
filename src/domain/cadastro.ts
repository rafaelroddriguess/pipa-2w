import { z } from 'zod';
import { cpfValido, formatarCpf, normalizarCpf } from './cpf';
import { lerSalario } from './importacao';

export const SITUACOES = ['Ativo', 'Em experiência', 'Afastado', 'Aviso prévio', 'Desligado'] as const;

const opcional = z.string().trim().max(300).transform((v) => v || null);
const dataCivil = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (!v) return null;
    const r = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    const d = r && new Date(Date.UTC(+r[1], +r[2] - 1, +r[3]));
    if (!d || d.getUTCDate() !== +r![3]) {
      ctx.addIssue({ code: 'custom', message: 'Data inválida.' });
      return z.NEVER;
    }
    return d;
  });

export const EdicaoCadastro = z.object({
  nome: z.string().trim().min(3, 'Informe o nome.').max(150),
  funcao: z.string().trim().min(2, 'Informe a função.').max(100),
  posto: opcional,
  escala: opcional,
  situacao: z.enum(SITUACOES, { message: 'Situação inválida.' }),
  matricula: z.string().trim().max(20).transform((v) => v || null),
  cpf: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = normalizarCpf(v);
      if (!cpfValido(n)) {
        ctx.addIssue({ code: 'custom', message: 'CPF inválido.' });
        return z.NEVER;
      }
      return n;
    }),
  telefone: opcional,
  endereco: opcional,
  dataNascimento: dataCivil,
  admissao: dataCivil,
  salarioCentavos: z.string().trim().transform((v, ctx) => {
    if (!v) return null;
    const c = lerSalario(v);
    if (c === null) {
      ctx.addIssue({ code: 'custom', message: 'Salário inválido.' });
      return z.NEVER;
    }
    return c;
  }),
  rg: opcional,
  ctps: opcional,
  pis: opcional,
  clienteRegistro: opcional,
});
export type EdicaoCadastro = z.output<typeof EdicaoCadastro>;

const OPERACIONAIS = { nome: 'Nome', funcao: 'Função', posto: 'Posto', escala: 'Escala', situacao: 'Situação' } as const;
const PESSOAIS = {
  matricula: 'Matrícula', cpf: 'CPF', telefone: 'Telefone', endereco: 'Endereço', dataNascimento: 'Nascimento', admissao: 'Admissão',
  salarioCentavos: 'Salário', rg: 'RG', ctps: 'CTPS', pis: 'PIS', clienteRegistro: 'Cliente no registro',
} as const;

type Valor = string | number | Date | null;
const igual = (a: Valor, b: Valor) => (a instanceof Date || b instanceof Date ? a?.valueOf() === b?.valueOf() : (a ?? null) === (b ?? null));
const mostrar = (k: string, v: Valor) =>
  v === null || v === '' ? '(vazio)' : v instanceof Date ? v.toISOString().slice(0, 10).split('-').reverse().join('/') : k === 'cpf' ? formatarCpf(String(v)) : String(v);

/**
 * O que mudou. As mudanças operacionais (nome, função, posto, escala, situação) vão para a
 * linha do tempo, que o fiscal também lê. As de dados pessoais só são nomeadas, sem valores.
 */
export function compararCadastro(antes: Record<keyof EdicaoCadastro, Valor>, depois: EdicaoCadastro) {
  const operacionais = (Object.keys(OPERACIONAIS) as (keyof typeof OPERACIONAIS)[])
    .filter((k) => !igual(antes[k], depois[k]))
    .map((k) => `${OPERACIONAIS[k]}: ${mostrar(k, antes[k])} → ${mostrar(k, depois[k])}`);
  const pessoais = (Object.keys(PESSOAIS) as (keyof typeof PESSOAIS)[]).filter((k) => !igual(antes[k], depois[k]));
  return { operacionais, pessoais, camposPessoais: pessoais.map((k) => PESSOAIS[k]), mudouPosto: !igual(antes.posto, depois.posto) };
}

/** Texto do registro que a mudança deixa no prontuário. */
export function textoDaMudanca(mudancas: ReturnType<typeof compararCadastro>, motivo: string) {
  const linhas = [...mudancas.operacionais];
  if (mudancas.camposPessoais.length) linhas.push(`Dados pessoais atualizados: ${mudancas.camposPessoais.join(', ')}.`);
  return `Cadastro atualizado.\n${linhas.join('\n')}${motivo ? `\nMotivo: ${motivo}` : ''}`;
}

/** Anos completos entre uma data civil e hoje (também civil). */
export function anosCompletos(desde: Date, hoje: Date): number {
  const a = hoje.getUTCFullYear() - desde.getUTCFullYear();
  const antes = hoje.getUTCMonth() < desde.getUTCMonth() || (hoje.getUTCMonth() === desde.getUTCMonth() && hoje.getUTCDate() < desde.getUTCDate());
  return a - (antes ? 1 : 0);
}

/** "2 anos e 3 meses", "5 meses", "12 dias". */
export function tempoDeCasa(admissao: Date, hoje: Date): string {
  if (admissao > hoje) return 'ainda não começou';
  let meses = (hoje.getUTCFullYear() - admissao.getUTCFullYear()) * 12 + hoje.getUTCMonth() - admissao.getUTCMonth();
  if (hoje.getUTCDate() < admissao.getUTCDate()) meses--;
  if (meses < 1) {
    const dias = Math.round((hoje.getTime() - admissao.getTime()) / 86_400_000);
    return `${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  }
  const anos = Math.floor(meses / 12);
  const resto = meses % 12;
  const p = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
  if (!anos) return p(resto, 'mês', 'meses');
  return resto ? `${p(anos, 'ano', 'anos')} e ${p(resto, 'mês', 'meses')}` : p(anos, 'ano', 'anos');
}

export function formatarSalario(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
