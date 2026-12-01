import type { TipoRegistro } from '@prisma/client';

const DIA = 86_400_000;
const COM_PRAZO: TipoRegistro[] = ['OCORRENCIA', 'ADVERTENCIA', 'SUSPENSAO'];

type R = { tipo: TipoRegistro; dataFato: Date; criadoEm: Date; autorId: string };

/**
 * Métricas do piloto. "Em 24h" = ocorrências, advertências e suspensões lançadas até 24h após o fato.
 * Semana = últimos 7 dias até `agora`, pela data em que o registro foi lançado.
 */
export function metricasPiloto(registros: R[], fiscais: { id: string }[], agora: Date) {
  const comPrazo = registros.filter((r) => COM_PRAZO.includes(r.tipo));
  const noPrazo = comPrazo.filter((r) => r.criadoEm.getTime() - r.dataFato.getTime() <= DIA).length;
  const semana = registros.filter((r) => r.criadoEm.getTime() > agora.getTime() - 7 * DIA && r.criadoEm <= agora);
  const porTipoSemana: Partial<Record<TipoRegistro, number>> = {};
  for (const r of semana) porTipoSemana[r.tipo] = (porTipoSemana[r.tipo] ?? 0) + 1;
  const ids = new Set(fiscais.map((f) => f.id));
  const ativos = new Set(semana.filter((r) => ids.has(r.autorId)).map((r) => r.autorId));
  return {
    pctEm24h: comPrazo.length ? Math.round((noPrazo / comPrazo.length) * 100) : 0,
    totalPrazo: comPrazo.length,
    porTipoSemana,
    fiscaisAtivosSemana: ativos.size,
    totalFiscais: fiscais.length,
  };
}
