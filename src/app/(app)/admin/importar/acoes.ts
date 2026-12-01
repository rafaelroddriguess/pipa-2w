'use server';
import { exigirPerfil } from '@/auth/guard';
import { analisarArquivo, importarColaboradores } from '@/data/importacao';
import { ErroNegocio } from '@/domain/erros';
import type { ErroLinha } from '@/domain/importacao';

export type Analise =
  | { ok: true; validas: { nome: string; funcao: string; posto?: string }[]; erros: ErroLinha[] }
  | { ok: false; erro: string };

export async function analisar(form: FormData): Promise<Analise> {
  await exigirPerfil('RH', 'GESTAO');
  try {
    const { validas, erros } = await analisarArquivo(form.get('planilha') as File);
    return { ok: true, validas: validas.map(({ nome, funcao, posto }) => ({ nome, funcao, posto })), erros };
  } catch (e) {
    if (e instanceof ErroNegocio) return { ok: false, erro: e.message };
    throw e;
  }
}

export async function importar(form: FormData): Promise<{ ok: true; criados: number; de?: string; ate?: string } | { ok: false; erro: string }> {
  const u = await exigirPerfil('RH', 'GESTAO');
  try {
    const { validas } = await analisarArquivo(form.get('planilha') as File);
    if (!validas.length) return { ok: false, erro: 'Nenhuma linha válida para importar.' };
    const criados = await importarColaboradores(u.id, validas);
    return { ok: true, criados: criados.length, de: criados[0]?.codigo, ate: criados.at(-1)?.codigo };
  } catch (e) {
    if (e instanceof ErroNegocio) return { ok: false, erro: e.message };
    throw e;
  }
}
