import * as XLSX from 'xlsx';
import { db } from './db';
import { registrarAuditoria } from './auditoria';
import { analisarPlanilha, type NovoColaborador } from '@/domain/importacao';
import { proximoCodigo } from '@/domain/codigo';
import { semAcento } from '@/domain/texto';
import { ErroNegocio } from '@/domain/erros';

/** Ano usado no código COL: o manual vale a partir de 2027, então o piloto já usa 2027. */
export const anoDoCodigo = (agora = new Date()) => Math.max(agora.getFullYear(), 2027);

export async function lerPlanilha(arquivo: File): Promise<Record<string, unknown>[]> {
  if (arquivo.size === 0) throw new ErroNegocio('DADOS_INVALIDOS', 'Escolha uma planilha.');
  if (arquivo.size > 5 * 1024 * 1024) throw new ErroNegocio('DADOS_INVALIDOS', 'A planilha passa de 5 MB.');
  try {
    const wb = XLSX.read(Buffer.from(await arquivo.arrayBuffer()), { type: 'buffer', raw: true, codepage: 65001 });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { raw: false, defval: '', dateNF: 'dd/mm/yyyy' });
  } catch {
    throw new ErroNegocio('DADOS_INVALIDOS', 'Não consegui ler o arquivo. Envie uma planilha .xlsx ou .csv.');
  }
}

export async function analisarArquivo(arquivo: File) {
  const linhas = await lerPlanilha(arquivo);
  const existentes = new Set((await db.colaborador.findMany({ select: { cpf: true } })).map((c) => c.cpf));
  return analisarPlanilha(linhas, existentes);
}

export async function importarColaboradores(usuarioId: string, novos: NovoColaborador[]) {
  const ano = anoDoCodigo();
  const criados = await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('LOCK TABLE "Colaborador" IN SHARE ROW EXCLUSIVE MODE');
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
  await registrarAuditoria(usuarioId, 'IMPORTACAO', 'Colaborador', null, {
    quantidade: criados.length,
    de: criados[0]?.codigo,
    ate: criados.at(-1)?.codigo,
  });
  return criados;
}
