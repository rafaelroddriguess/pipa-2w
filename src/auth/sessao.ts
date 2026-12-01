import { cookies } from 'next/headers';
import { createHash, randomBytes } from 'node:crypto';
import { db } from '@/data/db';

const COOKIE = 'pipa_sessao';
const DURACAO_MS = 12 * 60 * 60 * 1000;
const hash = (t: string) => createHash('sha256').update(t).digest('hex');

export async function criarSessao(usuarioId: string) {
  const token = randomBytes(32).toString('base64url');
  const expiraEm = new Date(Date.now() + DURACAO_MS);
  await db.sessao.create({ data: { id: hash(token), usuarioId, expiraEm } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/',
    expires: expiraEm,
  });
}

export async function lerSessao() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const sessao = await db.sessao.findUnique({ where: { id: hash(token) }, include: { usuario: true } });
  if (!sessao || sessao.expiraEm < new Date() || !sessao.usuario.ativo) return null;
  return sessao;
}

export async function marcarDoisFatores(sessaoId: string) {
  await db.sessao.update({ where: { id: sessaoId }, data: { doisFatoresOk: true } });
}

export async function encerrarSessao() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.sessao.deleteMany({ where: { id: hash(token) } });
  jar.delete(COOKIE);
}
