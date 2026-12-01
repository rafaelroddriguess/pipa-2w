import { lerSessao } from '@/auth/sessao';
import { db } from '@/data/db';
import { lerArquivo } from '@/data/anexos';
import { registrarAuditoria } from '@/data/auditoria';
import { podeVerConteudo } from '@/domain/permissoes';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await lerSessao();
  if (!s || !s.doisFatoresOk || !s.usuario.termoAceitoEm) return new Response('Não autenticado', { status: 401 });
  const anexo = await db.anexo.findUnique({ where: { id }, include: { registro: { select: { tipo: true } } } });
  if (!anexo) return new Response('Não encontrado', { status: 404 });
  if (!podeVerConteudo(s.usuario.perfil, anexo.registro.tipo)) {
    await registrarAuditoria(s.usuarioId, 'ANEXO_NEGADO', 'Anexo', anexo.id);
    return new Response('Acesso não permitido', { status: 403 });
  }
  await registrarAuditoria(s.usuarioId, 'ANEXO_VISTO', 'Anexo', anexo.id);
  const corpo = await lerArquivo(anexo.caminho);
  return new Response(new Uint8Array(corpo), {
    headers: {
      'Content-Type': anexo.mime,
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(anexo.nome)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
