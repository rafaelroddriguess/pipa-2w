import { z } from 'zod';
import type { Perfil, Prisma, TipoRegistro } from '@prisma/client';
import { db } from './db';
import { registrarAuditoria } from './auditoria';
import { gravarArquivo, validarArquivo } from './anexos';
import { ErroNegocio } from '@/domain/erros';
import { validarAssinaturas } from '@/domain/disciplina';
import { ocultarRegistro, podeCriar, podeVerDadosPessoais, TIPOS } from '@/domain/permissoes';

export type Autor = { id: string; perfil: Perfil };

const Testemunha = z.object({ nome: z.string().trim().max(120), assinatura: z.string().max(700_000) });

export const DadosRegistro = z.object({
  colaboradorId: z.string().min(1),
  tipo: z.enum(TIPOS as [TipoRegistro, ...TipoRegistro[]], { message: 'Tipo de registro inválido.' }),
  dataFato: z.date(),
  texto: z.string().trim().min(3, 'Descreva o fato com pelo menos 3 caracteres.').max(5000),
  corrigeId: z.string().optional(),
  assinatura: z.string().startsWith('data:image/png;base64,').max(700_000).optional(),
  recusouAssinar: z.boolean().default(false),
  testemunhas: z.array(Testemunha).max(2).optional(),
});
export type DadosRegistro = z.input<typeof DadosRegistro>;

/** Tipos que exigem assinatura do colaborador ou recusa com 2 testemunhas. */
export const TIPOS_COM_ASSINATURA: TipoRegistro[] = ['ADVERTENCIA', 'SUSPENSAO'];

export async function criarRegistro(autor: Autor, entrada: DadosRegistro, arquivos: File[] = []) {
  const parse = DadosRegistro.safeParse(entrada);
  if (!parse.success) throw new ErroNegocio('DADOS_INVALIDOS', parse.error.issues[0].message);
  const d = parse.data;
  if (!podeCriar(autor.perfil, d.tipo)) {
    throw new ErroNegocio('SEM_PERMISSAO', 'Seu perfil não pode criar este tipo de registro.');
  }
  if (d.dataFato.getTime() > Date.now() + 5 * 60_000) {
    throw new ErroNegocio('DADOS_INVALIDOS', 'A data do fato não pode estar no futuro.');
  }
  if (TIPOS_COM_ASSINATURA.includes(d.tipo)) {
    const erro = validarAssinaturas(d);
    if (erro) throw new ErroNegocio('ASSINATURA', erro);
  } else if (d.assinatura || d.recusouAssinar || d.testemunhas?.length) {
    d.assinatura = undefined;
    d.recusouAssinar = false;
    d.testemunhas = undefined;
  }
  const reais = arquivos.filter((f) => f.size > 0);
  reais.forEach(validarArquivo);

  const colaborador = await db.colaborador.findUnique({ where: { id: d.colaboradorId } });
  if (!colaborador) throw new ErroNegocio('NAO_ENCONTRADO', 'Colaborador não encontrado.');

  if (d.corrigeId) {
    const original = await db.registro.findUnique({ where: { id: d.corrigeId }, include: { correcao: true } });
    if (!original || original.colaboradorId !== d.colaboradorId) throw new ErroNegocio('NAO_ENCONTRADO', 'Registro original não encontrado.');
    if (original.correcao) throw new ErroNegocio('JA_CORRIGIDO', 'Este registro já foi corrigido; corrija a correção.');
    if (!podeCorrigir(autor, original)) throw new ErroNegocio('SEM_PERMISSAO', 'Só o autor, o RH ou a gestão podem corrigir este registro.');
  }

  const registro = await db.$transaction(async (tx) => {
    const r = await tx.registro.create({
      data: {
        colaboradorId: d.colaboradorId,
        autorId: autor.id,
        tipo: d.tipo,
        dataFato: d.dataFato,
        texto: d.texto,
        corrigeId: d.corrigeId,
        assinaturaColaborador: d.assinatura,
        recusouAssinar: d.recusouAssinar,
        testemunhas: d.testemunhas as Prisma.InputJsonValue | undefined,
      },
    });
    if (d.corrigeId) await tx.registro.update({ where: { id: d.corrigeId }, data: { corrigido: true } });
    for (const f of reais) {
      const caminho = await gravarArquivo(r.id, f);
      await tx.anexo.create({ data: { registroId: r.id, nome: f.name.slice(0, 200), caminho, mime: f.type, tamanho: f.size } });
    }
    return r;
  });
  await registrarAuditoria(autor.id, d.corrigeId ? 'REGISTRO_CORRIGIDO' : 'REGISTRO_CRIADO', 'Registro', registro.id, {
    colaboradorId: d.colaboradorId,
    tipo: d.tipo,
    anexos: reais.length,
  });
  return registro;
}

export function podeCorrigir(autor: Autor, original: { autorId: string; tipo: TipoRegistro }) {
  if (!podeCriar(autor.perfil, original.tipo)) return false;
  return autor.perfil !== 'FISCAL' || original.autorId === autor.id;
}

export async function prontuario(usuario: Autor, colaboradorId: string) {
  const c = await db.colaborador.findUnique({
    where: { id: colaboradorId },
    include: {
      registros: {
        orderBy: [{ dataFato: 'desc' }, { criadoEm: 'desc' }],
        include: {
          autor: { select: { nome: true, perfil: true } },
          anexos: { select: { id: true, nome: true, mime: true } },
          correcao: { select: { id: true } },
        },
      },
    },
  });
  if (!c) return null;
  await registrarAuditoria(usuario.id, 'PRONTUARIO_VISTO', 'Colaborador', c.id);
  const pessoais = podeVerDadosPessoais(usuario.perfil);
  return {
    colaborador: {
      id: c.id,
      codigo: c.codigo,
      nome: c.nome,
      funcao: c.funcao,
      posto: c.posto,
      escala: c.escala,
      situacao: c.situacao,
      dadosPessoais: pessoais,
      cpf: pessoais ? c.cpf : null,
      telefone: pessoais ? c.telefone : null,
      endereco: pessoais ? c.endereco : null,
      dataNascimento: pessoais ? c.dataNascimento : null,
      matricula: pessoais ? c.matricula : null,
      admissao: pessoais ? c.admissao : null,
      salarioCentavos: pessoais ? c.salarioCentavos : null,
      rg: pessoais ? c.rg : null,
      ctps: pessoais ? c.ctps : null,
      pis: pessoais ? c.pis : null,
      clienteRegistro: pessoais ? c.clienteRegistro : null,
    },
    registros: c.registros.map((r) => {
      const visivel = ocultarRegistro(usuario.perfil, r);
      return {
        ...visivel,
        assinaturaColaborador: visivel.restrito ? null : r.assinaturaColaborador,
        testemunhas: visivel.restrito ? null : (r.testemunhas as { nome: string; assinatura: string }[] | null),
        podeCorrigir: !r.correcao && podeCorrigir(usuario, r),
      };
    }),
  };
}

export type Prontuario = NonNullable<Awaited<ReturnType<typeof prontuario>>>;
export type RegistroVisivel = Prontuario['registros'][number];
