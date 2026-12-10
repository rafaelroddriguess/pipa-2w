import type { Perfil, Prisma, TipoRegistro } from '@prisma/client';
import { db } from './db';
import { podeVerConteudo, podeVerDadosPessoais } from '@/domain/permissoes';
import { semAcento } from '@/domain/texto';
import { normalizarCpf } from '@/domain/cpf';

export type ItemLista = {
  id: string;
  codigo: string;
  nome: string;
  posto: string | null;
  funcao: string;
  cpf?: string;
  ultimoRegistro?: { tipo: TipoRegistro; resumo: string; dataFato: Date };
};

export async function listarColaboradores(perfil: Perfil, busca?: string): Promise<ItemLista[]> {
  const q = semAcento(busca ?? '');
  const ou: Prisma.ColaboradorWhereInput[] = [];
  if (q) {
    ou.push({ nomeBusca: { contains: q } });
    ou.push({ codigo: { contains: q, mode: 'insensitive' } });
    ou.push({ matricula: q.trim() });
    ou.push({ posto: { contains: busca!.trim(), mode: 'insensitive' } });
    const digitos = normalizarCpf(q);
    if (podeVerDadosPessoais(perfil) && digitos.length >= 3 && /^[\d.\-\s]+$/.test(q)) {
      ou.push({ cpf: { contains: digitos } });
    }
  }
  const linhas = await db.colaborador.findMany({
    where: ou.length ? { OR: ou } : undefined,
    include: { registros: { orderBy: { dataFato: 'desc' }, take: 1, select: { tipo: true, texto: true, dataFato: true } } },
  });
  const itens: ItemLista[] = linhas.map((c) => {
    const r = c.registros[0];
    return {
      id: c.id,
      codigo: c.codigo,
      nome: c.nome,
      posto: c.posto,
      funcao: c.funcao,
      cpf: podeVerDadosPessoais(perfil) ? (c.cpf ?? undefined) : undefined,
      ultimoRegistro: r
        ? { tipo: r.tipo, dataFato: r.dataFato, resumo: podeVerConteudo(perfil, r.tipo) ? r.texto : 'Registro restrito' }
        : undefined,
    };
  });
  return itens.sort((a, b) => {
    const ta = a.ultimoRegistro?.dataFato.getTime() ?? 0;
    const tb = b.ultimoRegistro?.dataFato.getTime() ?? 0;
    return tb - ta || a.nome.localeCompare(b.nome, 'pt-BR');
  });
}

export async function buscarColaborador(id: string) {
  return db.colaborador.findUnique({ where: { id } });
}

export async function dadosDoQuadro() {
  return db.colaborador.findMany({
    select: { id: true, nome: true, posto: true, situacao: true, dataNascimento: true, admissao: true },
  });
}
