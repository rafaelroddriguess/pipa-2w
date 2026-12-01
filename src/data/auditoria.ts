import type { Prisma } from '@prisma/client';
import { db } from './db';

export async function registrarAuditoria(
  usuarioId: string | null,
  acao: string,
  alvo: string,
  alvoId?: string | null,
  detalhe?: Prisma.InputJsonValue,
) {
  await db.auditoria.create({ data: { usuarioId, acao, alvo, alvoId: alvoId ?? null, detalhe } });
}
