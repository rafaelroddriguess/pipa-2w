import { z } from 'zod';
import type { Perfil, Prisma, TipoRegistroCliente } from '@prisma/client';
import { db } from './db';
import { registrarAuditoria } from './auditoria';
import { gravarArquivo, validarArquivo } from './anexos';
import { ErroNegocio } from '@/domain/erros';
import { semAcento } from '@/domain/texto';
import {
  CadastroCliente, TIPOS_CLIENTE, chavePosto, montarQuadroClientes, normalizarCnpj, podeCriarRegistroCliente,
  podeEditarCliente, podeVerComercial, podeVerRegistroCliente, sugerirRazaoSocial,
} from '@/domain/clientes';

export type Autor = { id: string; perfil: Perfil };

const desligado = (s: string) => semAcento(s).includes('deslig');

export async function buscarClientes(perfil: Perfil, busca: string) {
  const q = busca.trim();
  const chave = semAcento(q);
  const ou: Prisma.ClienteWhereInput[] = [
    { nomeBusca: { contains: chave } },
    { razaoSocial: { contains: q, mode: 'insensitive' } },
    { postos: { some: { nomeBusca: { contains: chave } } } },
  ];
  const digitos = normalizarCnpj(q);
  if (digitos.length >= 4 && /^[\d./\-\s]+$/.test(q)) ou.push({ cnpj: { contains: digitos } });
  const clientes = await db.cliente.findMany({
    where: { OR: ou },
    include: {
      postos: { select: { nome: true } },
      registros: {
        where: podeVerComercial(perfil) ? {} : { tipo: { in: TIPOS_CLIENTE.filter((t) => podeVerRegistroCliente(perfil, t)) } },
        orderBy: { dataFato: 'desc' },
        take: 1,
        select: { tipo: true, texto: true, dataFato: true },
      },
    },
    orderBy: { nome: 'asc' },
  });
  const equipe = await contarEquipes(clientes);
  return clientes.map((c) => ({
    id: c.id,
    nome: c.nome,
    razaoSocial: c.razaoSocial,
    situacao: c.situacao,
    postos: c.postos.map((p) => p.nome),
    pessoas: equipe.get(c.id) ?? 0,
    ultimo: c.registros[0] ?? null,
  }));
}

async function contarEquipes(clientes: { id: string; postos: { nome: string }[] }[]) {
  const colaboradores = await db.colaborador.findMany({ where: { posto: { not: null } }, select: { posto: true, situacao: true } });
  const q = montarQuadroClientes(
    clientes.map((c) => ({ id: c.id, nome: '', situacao: '', fimContrato: null, proximoReajuste: null, efetivoContratado: null, postos: c.postos.map((p) => p.nome) })),
    colaboradores,
    new Date(),
  );
  return q.equipe;
}

export async function dadosQuadroClientes() {
  const desde = new Date(Date.now() - 30 * 86_400_000);
  const [clientes, colaboradores, reclamacoes] = await Promise.all([
    db.cliente.findMany({ include: { postos: { select: { nome: true } } } }),
    db.colaborador.findMany({ where: { posto: { not: null } }, select: { posto: true, situacao: true } }),
    db.registroCliente.findMany({
      where: { tipo: 'RECLAMACAO', dataFato: { gte: desde }, corrigido: false },
      orderBy: { dataFato: 'desc' },
      select: { id: true, texto: true, dataFato: true, cliente: { select: { id: true, nome: true } } },
    }),
  ]);
  return {
    clientes: clientes.map((c) => ({ ...c, postos: c.postos.map((p) => p.nome) })),
    colaboradores,
    reclamacoes,
  };
}

/** Postos que ainda não pertencem a nenhum cliente, com quantas pessoas e a razão social provável. */
export async function postosSemCliente() {
  const [vinculados, colaboradores] = await Promise.all([
    db.clientePosto.findMany({ select: { nomeBusca: true } }),
    db.colaborador.findMany({ where: { posto: { not: null } }, select: { posto: true, situacao: true, clienteRegistro: true } }),
  ]);
  const usados = new Set(vinculados.map((v) => v.nomeBusca));
  const grupos = new Map<string, { nome: string; pessoas: number; registros: (string | null)[] }>();
  for (const c of colaboradores) {
    if (!c.posto?.trim() || desligado(c.situacao)) continue;
    const k = chavePosto(c.posto);
    if (usados.has(k)) continue;
    const g = grupos.get(k) ?? { nome: c.posto.trim(), pessoas: 0, registros: [] };
    g.pessoas++;
    g.registros.push(c.clienteRegistro);
    grupos.set(k, g);
  }
  return [...grupos.values()]
    .map((g) => ({ nome: g.nome, pessoas: g.pessoas, razaoSugerida: sugerirRazaoSocial(g.registros) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Ficha do cliente, já recortada para o perfil de quem vê. */
export async function fichaCliente(usuario: Autor, id: string) {
  const c = await db.cliente.findUnique({
    where: { id },
    include: {
      postos: { orderBy: { nome: 'asc' } },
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
  await registrarAuditoria(usuario.id, 'CLIENTE_VISTO', 'Cliente', c.id);
  const chaves = new Set(c.postos.map((p) => p.nomeBusca));
  const todos = await db.colaborador.findMany({
    where: { posto: { not: null } },
    select: { id: true, nome: true, codigo: true, funcao: true, posto: true, escala: true, situacao: true },
    orderBy: { nome: 'asc' },
  });
  const equipe = todos.filter((col) => chaves.has(chavePosto(col.posto!)) && !desligado(col.situacao));
  const comercial = podeVerComercial(usuario.perfil);
  return {
    cliente: {
      id: c.id,
      nome: c.nome,
      razaoSocial: c.razaoSocial,
      cnpj: c.cnpj,
      endereco: c.endereco,
      contatoNome: c.contatoNome,
      contatoTelefone: c.contatoTelefone,
      contatoEmail: c.contatoEmail,
      situacao: c.situacao,
      efetivoContratado: c.efetivoContratado,
      postos: c.postos.map((p) => p.nome),
      comercial,
      inicioContrato: comercial ? c.inicioContrato : null,
      fimContrato: comercial ? c.fimContrato : null,
      proximoReajuste: comercial ? c.proximoReajuste : null,
      valorMensalCentavos: comercial ? c.valorMensalCentavos : null,
    },
    equipe,
    registros: c.registros
      .filter((r) => podeVerRegistroCliente(usuario.perfil, r.tipo))
      .map((r) => ({ ...r, podeCorrigir: !r.correcao && podeCorrigirCliente(usuario, r) })),
    ocultos: c.registros.filter((r) => !podeVerRegistroCliente(usuario.perfil, r.tipo)).length,
  };
}

export type FichaCliente = NonNullable<Awaited<ReturnType<typeof fichaCliente>>>;
export type RegistroClienteVisivel = FichaCliente['registros'][number];

/** Cria ou atualiza o cadastro (só gestão). Postos já ligados a outro cliente são recusados. */
export async function salvarCliente(autor: Autor, id: string | null, entrada: Record<string, unknown>) {
  if (!podeEditarCliente(autor.perfil)) throw new ErroNegocio('SEM_PERMISSAO', 'Só a gestão cadastra e edita clientes.');
  const parse = CadastroCliente.safeParse(entrada);
  if (!parse.success) throw new ErroNegocio('DADOS_INVALIDOS', parse.error.issues[0].message);
  const { postos, ...dados } = parse.data;

  const porChave = new Map<string, string>();
  for (const p of postos) porChave.set(chavePosto(p), p);
  const chaves = [...porChave.keys()];
  const ocupados = await db.clientePosto.findMany({
    where: { nomeBusca: { in: chaves }, ...(id ? { NOT: { clienteId: id } } : {}) },
    select: { nome: true, cliente: { select: { nome: true } } },
  });
  if (ocupados.length) {
    const o = ocupados[0];
    throw new ErroNegocio('DADOS_INVALIDOS', `O posto "${o.nome}" já pertence a ${o.cliente.nome}.`);
  }
  if (dados.cnpj) {
    const outro = await db.cliente.findFirst({ where: { cnpj: dados.cnpj, ...(id ? { NOT: { id } } : {}) }, select: { nome: true } });
    if (outro) throw new ErroNegocio('DADOS_INVALIDOS', `Este CNPJ já está no cadastro de ${outro.nome}.`);
  }

  const cliente = await db.$transaction(async (tx) => {
    const data = { ...dados, nomeBusca: semAcento(dados.nome) };
    const c = id ? await tx.cliente.update({ where: { id }, data }) : await tx.cliente.create({ data });
    await tx.clientePosto.deleteMany({ where: { clienteId: c.id, nomeBusca: { notIn: chaves } } });
    for (const [k, nome] of porChave) {
      await tx.clientePosto.upsert({ where: { nomeBusca: k }, create: { clienteId: c.id, nome, nomeBusca: k }, update: { nome } });
    }
    return c;
  });
  await registrarAuditoria(autor.id, id ? 'CLIENTE_EDITADO' : 'CLIENTE_CRIADO', 'Cliente', cliente.id, { postos });
  return cliente;
}

export const DadosRegistroCliente = z.object({
  clienteId: z.string().min(1),
  tipo: z.enum(TIPOS_CLIENTE as [TipoRegistroCliente, ...TipoRegistroCliente[]], { message: 'Tipo de registro inválido.' }),
  dataFato: z.date(),
  texto: z.string().trim().min(3, 'Descreva o fato com pelo menos 3 caracteres.').max(5000),
  corrigeId: z.string().optional(),
});

export function podeCorrigirCliente(autor: Autor, original: { autorId: string; tipo: TipoRegistroCliente }) {
  if (!podeCriarRegistroCliente(autor.perfil, original.tipo)) return false;
  return autor.perfil !== 'FISCAL' || original.autorId === autor.id;
}

export async function criarRegistroCliente(autor: Autor, entrada: z.input<typeof DadosRegistroCliente>, arquivos: File[] = []) {
  const parse = DadosRegistroCliente.safeParse(entrada);
  if (!parse.success) throw new ErroNegocio('DADOS_INVALIDOS', parse.error.issues[0].message);
  const d = parse.data;
  if (!podeCriarRegistroCliente(autor.perfil, d.tipo)) {
    throw new ErroNegocio('SEM_PERMISSAO', 'Seu perfil não pode criar este tipo de registro.');
  }
  if (d.dataFato.getTime() > Date.now() + 5 * 60_000) {
    throw new ErroNegocio('DADOS_INVALIDOS', 'A data do fato não pode estar no futuro.');
  }
  const reais = arquivos.filter((f) => f.size > 0);
  reais.forEach(validarArquivo);
  const cliente = await db.cliente.findUnique({ where: { id: d.clienteId }, select: { id: true } });
  if (!cliente) throw new ErroNegocio('NAO_ENCONTRADO', 'Cliente não encontrado.');
  if (d.corrigeId) {
    const o = await db.registroCliente.findUnique({ where: { id: d.corrigeId }, include: { correcao: true } });
    if (!o || o.clienteId !== d.clienteId) throw new ErroNegocio('NAO_ENCONTRADO', 'Registro original não encontrado.');
    if (o.correcao) throw new ErroNegocio('JA_CORRIGIDO', 'Este registro já foi corrigido; corrija a correção.');
    if (!podeCorrigirCliente(autor, o)) throw new ErroNegocio('SEM_PERMISSAO', 'Só o autor ou a gestão podem corrigir este registro.');
  }
  const registro = await db.$transaction(async (tx) => {
    const r = await tx.registroCliente.create({
      data: { clienteId: d.clienteId, autorId: autor.id, tipo: d.tipo, dataFato: d.dataFato, texto: d.texto, corrigeId: d.corrigeId },
    });
    if (d.corrigeId) await tx.registroCliente.update({ where: { id: d.corrigeId }, data: { corrigido: true } });
    for (const f of reais) {
      const caminho = await gravarArquivo(`cliente-${r.id}`, f);
      await tx.anexo.create({ data: { registroClienteId: r.id, nome: f.name.slice(0, 200), caminho, mime: f.type, tamanho: f.size } });
    }
    return r;
  });
  await registrarAuditoria(autor.id, d.corrigeId ? 'REGISTRO_CLIENTE_CORRIGIDO' : 'REGISTRO_CLIENTE_CRIADO', 'RegistroCliente', registro.id, {
    clienteId: d.clienteId,
    tipo: d.tipo,
    anexos: reais.length,
  });
  return registro;
}

/** Cliente dono de um posto (para o link no prontuário do colaborador). */
export async function clienteDoPosto(posto: string | null) {
  if (!posto?.trim()) return null;
  const p = await db.clientePosto.findUnique({ where: { nomeBusca: chavePosto(posto) }, select: { cliente: { select: { id: true, nome: true } } } });
  return p?.cliente ?? null;
}
