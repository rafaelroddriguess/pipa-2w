import { z } from 'zod';
import type { Perfil, TipoRegistroCliente } from '@prisma/client';
import { lerSalario } from './importacao';
import { semAcento } from './texto';

export type { TipoRegistroCliente };

export const SITUACOES_CLIENTE = ['Proposta', 'Ativo', 'Encerrado'] as const;

export const TIPOS_CLIENTE: TipoRegistroCliente[] = [
  'ANOTACAO', 'VISITA', 'RECLAMACAO', 'ELOGIO', 'ORCAMENTO', 'CONTRATO', 'REAJUSTE', 'ENCERRAMENTO',
];

export const ROTULO_TIPO_CLIENTE: Record<TipoRegistroCliente, string> = {
  ANOTACAO: 'Anotação',
  VISITA: 'Visita',
  RECLAMACAO: 'Reclamação',
  ELOGIO: 'Elogio',
  ORCAMENTO: 'Orçamento',
  CONTRATO: 'Contrato / aditivo',
  REAJUSTE: 'Reajuste',
  ENCERRAMENTO: 'Encerramento',
};

/** Assuntos comerciais (valores, propostas, contratos): só a gestão lê e escreve. */
export const TIPOS_COMERCIAIS: TipoRegistroCliente[] = ['ORCAMENTO', 'CONTRATO', 'REAJUSTE', 'ENCERRAMENTO'];

export function podeVerComercial(perfil: Perfil): boolean {
  return perfil === 'GESTAO';
}

/** Cadastro do cliente e vínculo de postos: só a gestão. */
export function podeEditarCliente(perfil: Perfil): boolean {
  return perfil === 'GESTAO';
}

export function podeCriarRegistroCliente(perfil: Perfil, tipo: TipoRegistroCliente): boolean {
  return TIPOS_COMERCIAIS.includes(tipo) ? podeVerComercial(perfil) : true;
}

export function podeVerRegistroCliente(perfil: Perfil, tipo: TipoRegistroCliente): boolean {
  return podeCriarRegistroCliente(perfil, tipo);
}

export function tiposClienteCriaveis(perfil: Perfil): TipoRegistroCliente[] {
  return TIPOS_CLIENTE.filter((t) => podeCriarRegistroCliente(perfil, t));
}

/** Chave para casar o nome de posto digitado no cadastro do colaborador com o cliente. */
export function chavePosto(posto: string): string {
  return semAcento(posto).replace(/\s+/g, ' ');
}

export function normalizarCnpj(v: string): string {
  return v.replace(/\D/g, '');
}

export function cnpjValido(cnpj: string): boolean {
  const n = normalizarCnpj(cnpj);
  if (n.length !== 14 || /^(\d)\1{13}$/.test(n)) return false;
  const dv = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = base.split('').reduce((s, d, i) => s + Number(d) * pesos[i], 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(n.slice(0, 12));
  const d2 = dv(n.slice(0, 12) + d1);
  return n.endsWith(`${d1}${d2}`);
}

export function formatarCnpj(n: string): string {
  return n.length === 14 ? n.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : n;
}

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

export const CadastroCliente = z
  .object({
    nome: z.string().trim().min(2, 'Informe o nome do cliente.').max(120),
    razaoSocial: opcional,
    cnpj: z
      .string()
      .trim()
      .transform((v, ctx) => {
        if (!v) return null;
        const n = normalizarCnpj(v);
        if (!cnpjValido(n)) {
          ctx.addIssue({ code: 'custom', message: 'CNPJ inválido.' });
          return z.NEVER;
        }
        return n;
      }),
    endereco: opcional,
    contatoNome: opcional,
    contatoTelefone: opcional,
    contatoEmail: z
      .string()
      .trim()
      .max(200)
      .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'E-mail do contato inválido.')
      .transform((v) => v || null),
    situacao: z.enum(SITUACOES_CLIENTE, { message: 'Situação inválida.' }),
    efetivoContratado: z
      .string()
      .trim()
      .transform((v, ctx) => {
        if (!v) return null;
        const n = Number(v);
        if (!Number.isInteger(n) || n < 0 || n > 1000) {
          ctx.addIssue({ code: 'custom', message: 'Efetivo contratado deve ser um número de pessoas.' });
          return z.NEVER;
        }
        return n;
      }),
    inicioContrato: dataCivil,
    fimContrato: dataCivil,
    proximoReajuste: dataCivil,
    valorMensalCentavos: z.string().trim().transform((v, ctx) => {
      if (!v) return null;
      const c = lerSalario(v);
      if (c === null) {
        ctx.addIssue({ code: 'custom', message: 'Valor mensal inválido.' });
        return z.NEVER;
      }
      return c;
    }),
    postos: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
  })
  .refine((c) => !c.inicioContrato || !c.fimContrato || c.fimContrato >= c.inicioContrato, {
    message: 'O fim do contrato não pode ser antes do início.',
  });
export type CadastroCliente = z.output<typeof CadastroCliente>;

const DIA = 86_400_000;

export type ClienteParaQuadro = {
  id: string;
  nome: string;
  situacao: string;
  fimContrato: Date | null;
  proximoReajuste: Date | null;
  efetivoContratado: number | null;
  postos: string[];
};

export type ColaboradorNoPosto = { posto: string | null; situacao: string };

const desligado = (situacao: string) => semAcento(situacao).includes('deslig');

/**
 * Agrupa a equipe por cliente pelo nome do posto e aponta o que precisa de atenção:
 * contratos e reajustes chegando, efetivo abaixo do contratado e postos sem cliente.
 */
export function montarQuadroClientes(
  clientes: ClienteParaQuadro[],
  colaboradores: ColaboradorNoPosto[],
  hoje: Date,
  janelaDias = 60,
) {
  const dono = new Map<string, string>();
  for (const c of clientes) for (const p of c.postos) dono.set(chavePosto(p), c.id);

  const equipe = new Map<string, number>();
  const semCliente = new Map<string, { nome: string; pessoas: number }>();
  for (const col of colaboradores) {
    if (!col.posto || desligado(col.situacao)) continue;
    const k = chavePosto(col.posto);
    const id = dono.get(k);
    if (id) equipe.set(id, (equipe.get(id) ?? 0) + 1);
    else {
      const atual = semCliente.get(k) ?? { nome: col.posto.trim(), pessoas: 0 };
      atual.pessoas++;
      semCliente.set(k, atual);
    }
  }

  const emDias = (d: Date) => Math.round((d.getTime() - hoje.getTime()) / DIA);
  const ativos = clientes.filter((c) => c.situacao === 'Ativo');
  const porPrazo = <T extends { dias: number; nome: string }>(a: T, b: T) => a.dias - b.dias || a.nome.localeCompare(b.nome, 'pt-BR');

  return {
    ativos: ativos.length,
    propostas: clientes.filter((c) => c.situacao === 'Proposta').length,
    pessoasAlocadas: [...equipe.values()].reduce((s, n) => s + n, 0),
    equipe,
    contratosVencendo: ativos
      .filter((c) => c.fimContrato)
      .map((c) => ({ id: c.id, nome: c.nome, data: c.fimContrato!, dias: emDias(c.fimContrato!) }))
      .filter((c) => c.dias <= janelaDias)
      .sort(porPrazo),
    reajustes: ativos
      .filter((c) => c.proximoReajuste)
      .map((c) => ({ id: c.id, nome: c.nome, data: c.proximoReajuste!, dias: emDias(c.proximoReajuste!) }))
      .filter((c) => c.dias <= janelaDias)
      .sort(porPrazo),
    efetivoIncompleto: ativos
      .filter((c) => c.efetivoContratado != null && (equipe.get(c.id) ?? 0) < c.efetivoContratado)
      .map((c) => ({ id: c.id, nome: c.nome, contratado: c.efetivoContratado!, alocados: equipe.get(c.id) ?? 0 }))
      .sort((a, b) => b.contratado - b.alocados - (a.contratado - a.alocados) || a.nome.localeCompare(b.nome, 'pt-BR')),
    postosSemCliente: [...semCliente.values()].sort((a, b) => b.pessoas - a.pessoas || a.nome.localeCompare(b.nome, 'pt-BR')),
  };
}

/**
 * Sugestão de razão social para um posto: o "cliente no registro" mais comum entre quem
 * trabalha nele, ignorando os registros em nome das empresas do próprio grupo.
 */
export function sugerirRazaoSocial(
  clientesNoRegistro: (string | null)[],
  empresasDoGrupo: string[] = ['WILLER E WELBERTH'],
): string | null {
  const conta = new Map<string, number>();
  for (const c of clientesNoRegistro) {
    const v = c?.trim();
    if (!v || empresasDoGrupo.some((g) => semAcento(v).includes(semAcento(g)))) continue;
    conta.set(v, (conta.get(v) ?? 0) + 1);
  }
  let melhor: string | null = null;
  let n = 0;
  for (const [k, v] of conta) if (v > n) [melhor, n] = [k, v];
  return melhor ? melhor.replace(/\s*\d{3,4}\s*$/, '').trim() : null;
}
