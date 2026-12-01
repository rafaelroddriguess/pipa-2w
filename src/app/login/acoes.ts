'use server';
import { redirect } from 'next/navigation';
import { db } from '@/data/db';
import { conferirSenha } from '@/auth/senha';
import { criarSessao } from '@/auth/sessao';
import { registrarAuditoria } from '@/data/auditoria';

const MAX_FALHAS = 5;
const BLOQUEIO_MS = 15 * 60 * 1000;

export async function entrar(form: FormData) {
  const email = String(form.get('email') ?? '').trim().toLowerCase();
  const senha = String(form.get('senha') ?? '');
  const u = await db.usuario.findUnique({ where: { email } });
  if (!u || !u.ativo) redirect('/login?erro=credenciais');
  if (u.bloqueadoAte && u.bloqueadoAte > new Date()) redirect('/login?erro=bloqueado');
  if (!(await conferirSenha(senha, u.senhaHash))) {
    const falhas = u.falhasLogin + 1;
    const bloquear = falhas >= MAX_FALHAS;
    await db.usuario.update({
      where: { id: u.id },
      data: { falhasLogin: bloquear ? 0 : falhas, bloqueadoAte: bloquear ? new Date(Date.now() + BLOQUEIO_MS) : null },
    });
    await registrarAuditoria(u.id, bloquear ? 'LOGIN_BLOQUEADO' : 'LOGIN_FALHOU', 'Usuario', u.id);
    redirect(bloquear ? '/login?erro=bloqueado' : '/login?erro=credenciais');
  }
  await db.usuario.update({ where: { id: u.id }, data: { falhasLogin: 0, bloqueadoAte: null } });
  await criarSessao(u.id);
  redirect('/2fa');
}
