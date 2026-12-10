import type { Perfil, Prisma, TipoRegistro } from '@prisma/client';
import { db } from './db';
import { podeVerConteudo, podeVerDadosPessoais } from '@/domain/permissoes';
import { semAcento } from '@/domain/texto';
import { normalizarCpf } from '@/domain/cpf';
import { ErroNegocio } from '@/domain/erros';
import { EdicaoCadastro, compararCadastro, textoDaMudanca } from '@/domain/cadastro';

export type ItemLista = {
  id: string;
  codigo: string;
  nome: string;
  posto: string | null;
  funcao: string;
  situacao: string;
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
      situacao: c.situacao,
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

/**
 * RH ou gestão editam o cadastro. Mudanças de nome, função, posto, escala ou situação
 * viram um registro no prontuário (com motivo) e tudo vai para a auditoria.
 */
export async function atualizarCadastro(
  autor: { id: string; perfil: Perfil },
  id: string,
  entrada: Record<string, string>,
  opcoes: { motivo: string; efeito: Date; agora?: Date },
) {
  if (!podeVerDadosPessoais(autor.perfil)) throw new ErroNegocio('SEM_PERMISSAO', 'Só RH e gestão editam o cadastro.');
  const parse = EdicaoCadastro.safeParse(entrada);
  if (!parse.success) throw new ErroNegocio('DADOS_INVALIDOS', parse.error.issues[0].message);
  const novo = parse.data;
  const atual = await db.colaborador.findUnique({ where: { id } });
  if (!atual) throw new ErroNegocio('NAO_ENCONTRADO', 'Colaborador não encontrado.');

  const mudancas = compararCadastro(atual, novo);
  if (!mudancas.operacionais.length && !mudancas.pessoais.length) return { mudou: false };
  const motivo = opcoes.motivo.trim().slice(0, 1000);
  if (atual.situacao !== novo.situacao && motivo.length < 3) {
    throw new ErroNegocio('DADOS_INVALIDOS', 'Informe o motivo da mudança de situação.');
  }
  const agora = opcoes.agora ?? new Date();
  if (opcoes.efeito.getTime() > agora.getTime() + 5 * 60_000) {
    throw new ErroNegocio('DADOS_INVALIDOS', 'A data da mudança não pode estar no futuro.');
  }
  for (const [campo, rotulo] of [['cpf', 'CPF'], ['matricula', 'matrícula']] as const) {
    const v = novo[campo];
    if (v && v !== atual[campo]) {
      const outro = await db.colaborador.findFirst({ where: { [campo]: v, NOT: { id } }, select: { nome: true } });
      if (outro) throw new ErroNegocio('DADOS_INVALIDOS', `${rotulo === 'CPF' ? 'Este CPF' : 'Esta matrícula'} já pertence a ${outro.nome}.`);
    }
  }

  await db.$transaction(async (tx) => {
    await tx.colaborador.update({ where: { id }, data: { ...novo, nomeBusca: semAcento(novo.nome) } });
    if (mudancas.operacionais.length) {
      const soPosto = mudancas.mudouPosto && mudancas.operacionais.length === 1;
      await tx.registro.create({
        data: {
          colaboradorId: id,
          autorId: autor.id,
          tipo: soPosto ? 'MUDANCA_POSTO' : 'ANOTACAO',
          dataFato: opcoes.efeito,
          texto: textoDaMudanca(mudancas, motivo),
        },
      });
    }
    await tx.auditoria.create({
      data: {
        usuarioId: autor.id,
        acao: 'CADASTRO_EDITADO',
        alvo: 'Colaborador',
        alvoId: id,
        detalhe: { operacionais: mudancas.operacionais, pessoais: mudancas.camposPessoais },
      },
    });
  });
  return { mudou: true };
}
