'use server';
import { exigirPerfil } from '@/auth/guard';
import { analisarArquivo, importarColaboradores } from '@/data/importacao';
import { ErroNegocio } from '@/domain/erros';
import type { ErroLinha } from '@/domain/importacao';

export type Analise =
  | {
      ok: true;
      validas: { nome: string; funcao: string; posto?: string }[];
      atualizacoes: { nomeAtual: string; nome?: string; campos: string[] }[];
      semAlteracao: number;
      erros: ErroLinha[];
    }
  | { ok: false; erro: string };

export async function analisar(form: FormData): Promise<Analise> {
  await exigirPerfil('RH', 'GESTAO');
  try {
    const { validas, atualizacoes, semAlteracao, erros } = await analisarArquivo(form.get('planilha') as File);
    return {
      ok: true,
      validas: validas.map(({ nome, funcao, posto }) => ({ nome, funcao, posto })),
      atualizacoes: atualizacoes.map(({ nomeAtual, dados, campos }) => ({ nomeAtual, nome: dados.nome, campos })),
      semAlteracao,
      erros,
    };
  } catch (e) {
    if (e instanceof ErroNegocio) return { ok: false, erro: e.message };
    throw e;
  }
}

export async function importar(form: FormData): Promise<{ ok: true; criados: number; atualizados: number; de?: string; ate?: string } | { ok: false; erro: string }> {
  const u = await exigirPerfil('RH', 'GESTAO');
  try {
    const { validas, atualizacoes } = await analisarArquivo(form.get('planilha') as File);
    if (!validas.length && !atualizacoes.length) return { ok: false, erro: 'Nenhuma linha para importar ou atualizar.' };
    const { criados, atualizados } = await importarColaboradores(u.id, validas, atualizacoes);
    return { ok: true, criados: criados.length, atualizados, de: criados[0]?.codigo, ate: criados.at(-1)?.codigo };
  } catch (e) {
    if (e instanceof ErroNegocio) return { ok: false, erro: e.message };
    throw e;
  }
}
