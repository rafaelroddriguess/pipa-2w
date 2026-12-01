import { redirect, forbidden } from 'next/navigation';
import type { Perfil } from '@prisma/client';
import { lerSessao } from './sessao';

export type UsuarioLogado = { id: string; nome: string; perfil: Perfil; email: string };

/** Garante sessão completa: login, 2 etapas e termo de ciência aceito. */
export async function exigirUsuario(): Promise<UsuarioLogado> {
  const s = await lerSessao();
  if (!s) redirect('/login');
  if (!s.doisFatoresOk) redirect('/2fa');
  if (!s.usuario.termoAceitoEm) redirect('/termo');
  const { id, nome, perfil, email } = s.usuario;
  return { id, nome, perfil, email };
}

export async function exigirPerfil(...perfis: Perfil[]): Promise<UsuarioLogado> {
  const u = await exigirUsuario();
  if (!perfis.includes(u.perfil)) forbidden();
  return u;
}
