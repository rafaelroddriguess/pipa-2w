'use server';
import { redirect } from 'next/navigation';
import { db } from '@/data/db';
import { lerSessao } from '@/auth/sessao';
import { registrarAuditoria } from '@/data/auditoria';

export async function aceitarTermo(form: FormData) {
  const s = await lerSessao();
  if (!s || !s.doisFatoresOk) redirect('/login');
  if (form.get('aceite') !== 'sim') redirect('/termo?erro=1');
  await db.usuario.update({ where: { id: s.usuarioId }, data: { termoAceitoEm: new Date() } });
  await registrarAuditoria(s.usuarioId, 'TERMO_ACEITO', 'Usuario', s.usuarioId);
  redirect('/colaboradores');
}
