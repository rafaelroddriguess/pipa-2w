'use server';
import { redirect } from 'next/navigation';
import { db } from '@/data/db';
import { lerSessao, marcarDoisFatores } from '@/auth/sessao';
import { conferirCodigo } from '@/auth/totp';
import { registrarAuditoria } from '@/data/auditoria';

export async function confirmarCodigo(form: FormData) {
  const s = await lerSessao();
  if (!s) redirect('/login');
  const codigo = String(form.get('codigo') ?? '');
  const segredo = s.usuario.totpSecret;
  if (!segredo || !conferirCodigo(segredo, codigo)) {
    await registrarAuditoria(s.usuarioId, 'DOIS_FATORES_FALHOU', 'Usuario', s.usuarioId);
    redirect('/2fa?erro=1');
  }
  if (!s.usuario.totpAtivo) {
    await db.usuario.update({ where: { id: s.usuarioId }, data: { totpAtivo: true } });
    await registrarAuditoria(s.usuarioId, 'DOIS_FATORES_ATIVADO', 'Usuario', s.usuarioId);
  }
  await marcarDoisFatores(s.id);
  await registrarAuditoria(s.usuarioId, 'LOGIN', 'Usuario', s.usuarioId);
  redirect(s.usuario.termoAceitoEm ? '/colaboradores' : '/termo');
}
