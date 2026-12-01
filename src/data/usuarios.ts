import { z } from 'zod';
import type { Perfil } from '@prisma/client';
import { db } from './db';
import { registrarAuditoria } from './auditoria';
import { hashSenha, senhaForte } from '@/auth/senha';
import { ErroNegocio } from '@/domain/erros';

const Novo = z.object({
  nome: z.string().trim().min(3, 'Informe o nome completo.'),
  email: z.string().trim().toLowerCase().email('E-mail inválido.'),
  perfil: z.enum(['GESTAO', 'RH', 'FISCAL'], { message: 'Perfil inválido.' }),
  senha: z.string(),
});

export async function criarUsuario(adminId: string, entrada: { nome: string; email: string; perfil: Perfil; senha: string }) {
  const p = Novo.safeParse(entrada);
  if (!p.success) throw new ErroNegocio('DADOS_INVALIDOS', p.error.issues[0].message);
  if (!senhaForte(p.data.senha)) throw new ErroNegocio('DADOS_INVALIDOS', 'A senha inicial precisa ter 10 caracteres ou mais, com letras e números.');
  if (await db.usuario.findUnique({ where: { email: p.data.email } })) throw new ErroNegocio('DADOS_INVALIDOS', 'Já existe usuário com este e-mail.');
  const u = await db.usuario.create({
    data: { nome: p.data.nome, email: p.data.email, perfil: p.data.perfil, senhaHash: await hashSenha(p.data.senha) },
  });
  await registrarAuditoria(adminId, 'USUARIO_CRIADO', 'Usuario', u.id, { perfil: u.perfil });
  return u;
}

/** Desativa o usuário e encerra todas as sessões dele na hora. */
export async function definirAtivo(adminId: string, usuarioId: string, ativo: boolean) {
  if (adminId === usuarioId && !ativo) throw new ErroNegocio('DADOS_INVALIDOS', 'Você não pode desativar a si mesmo.');
  await db.$transaction([
    db.usuario.update({ where: { id: usuarioId }, data: { ativo } }),
    ...(ativo ? [] : [db.sessao.deleteMany({ where: { usuarioId } })]),
  ]);
  await registrarAuditoria(adminId, ativo ? 'USUARIO_REATIVADO' : 'USUARIO_DESATIVADO', 'Usuario', usuarioId);
}

/** Zera a verificação em 2 etapas (ex.: celular perdido). O usuário configura de novo no próximo login. */
export async function zerarDoisFatores(adminId: string, usuarioId: string) {
  await db.$transaction([
    db.usuario.update({ where: { id: usuarioId }, data: { totpSecret: null, totpAtivo: false } }),
    db.sessao.deleteMany({ where: { usuarioId } }),
  ]);
  await registrarAuditoria(adminId, 'DOIS_FATORES_ZERADO', 'Usuario', usuarioId);
}
