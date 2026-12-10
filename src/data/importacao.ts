import * as XLSX from 'xlsx';
import { db } from './db';
import { registrarAuditoria } from './auditoria';
import { analisarPlanilha, acharCabecalho, type Atualizacao, type NovoColaborador } from '@/domain/importacao';
import { proximoCodigo } from '@/domain/codigo';
import { semAcento } from '@/domain/texto';
import { ErroNegocio } from '@/domain/erros';

/** Ano usado no código COL: o manual vale a partir de 2027, então o piloto já usa 2027. */
export const anoDoCodigo = (agora = new Date()) => Math.max(agora.getFullYear(), 2027);

export type Planilha = { linhas: Record<string, unknown>[]; primeiraLinha: number };

export async function lerPlanilha(arquivo: File): Promise<Planilha> {
  if (arquivo.size === 0) throw new ErroNegocio('DADOS_INVALIDOS', 'Escolha uma planilha.');
  if (arquivo.size > 5 * 1024 * 1024) throw new ErroNegocio('DADOS_INVALIDOS', 'A planilha passa de 5 MB.');
  try {
    const wb = XLSX.read(Buffer.from(await arquivo.arrayBuffer()), { type: 'buffer', raw: true, codepage: 65001 });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const grade = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: '', dateNF: 'dd/mm/yyyy' });
    // planilhas do dia a dia costumam ter um título antes do cabeçalho
    const i = acharCabecalho(grade);
    const cab = (grade[i] ?? []).map((c) => String(c ?? '').trim());
    const linhas = grade.slice(i + 1).map((r) => Object.fromEntries(cab.map((k, j) => [k || `_col${j}`, r[j] ?? ''])));
    return { linhas, primeiraLinha: i + 2 };
  } catch {
    throw new ErroNegocio('DADOS_INVALIDOS', 'Não consegui ler o arquivo. Envie uma planilha .xlsx ou .csv.');
  }
}

export async function analisarArquivo(arquivo: File) {
  const { linhas, primeiraLinha } = await lerPlanilha(arquivo);
  const existentes = await db.colaborador.findMany({
    select: {
      id: true, nome: true, nomeBusca: true, cpf: true, matricula: true, funcao: true, posto: true, escala: true,
      situacao: true, telefone: true, endereco: true, dataNascimento: true, admissao: true,
      salarioCentavos: true, rg: true, ctps: true, pis: true, clienteRegistro: true,
    },
  });
  return analisarPlanilha(linhas, existentes, { primeiraLinha });
}

export async function importarColaboradores(usuarioId: string, novos: NovoColaborador[], atualizacoes: Atualizacao[] = []) {
  const ano = anoDoCodigo();
  const criados = await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('LOCK TABLE "Colaborador" IN SHARE ROW EXCLUSIVE MODE');
    for (const a of atualizacoes) {
      const dados = a.dados.nome ? { ...a.dados, nomeBusca: semAcento(a.dados.nome) } : a.dados;
      await tx.colaborador.update({ where: { id: a.id }, data: dados });
      await tx.auditoria.create({
        data: { usuarioId, acao: 'ATUALIZACAO_IMPORTACAO', alvo: 'Colaborador', alvoId: a.id, detalhe: { campos: a.campos } },
      });
    }
    const ultimo = await tx.colaborador.findFirst({
      where: { codigo: { startsWith: `COL-${ano}-` } },
      orderBy: { codigo: 'desc' },
      select: { codigo: true },
    });
    let codigo = ultimo?.codigo ?? null;
    const lista = [];
    for (const n of novos) {
      codigo = proximoCodigo(ano, codigo);
      lista.push(await tx.colaborador.create({ data: { ...n, codigo, nomeBusca: semAcento(n.nome) } }));
    }
    return lista;
  });
  if (criados.length) {
    await registrarAuditoria(usuarioId, 'IMPORTACAO', 'Colaborador', null, {
      quantidade: criados.length,
      de: criados[0]?.codigo,
      ate: criados.at(-1)?.codigo,
    });
  }
  return { criados, atualizados: atualizacoes.length };
}
