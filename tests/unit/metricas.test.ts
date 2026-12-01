import { describe, it, expect } from 'vitest';
import { metricasPiloto } from '@/domain/metricas';
import { dataFatoDeInput } from '@/domain/datas';

const agora = dataFatoDeInput('2026-12-05T12:00');
const reg = (tipo: string, fato: string, criado: string, autorId = 'f1') =>
  ({ tipo, dataFato: dataFatoDeInput(fato), criadoEm: dataFatoDeInput(criado), autorId }) as never;

describe('metricasPiloto', () => {
  it('conta registro em até 24h pelo horário de São Paulo', () => {
    const m = metricasPiloto(
      [
        reg('OCORRENCIA', '2026-12-01T23:00', '2026-12-02T22:59'),
        reg('ADVERTENCIA', '2026-12-01T23:00', '2026-12-02T23:01'),
        reg('ELOGIO', '2026-12-01T10:00', '2026-12-04T10:00'),
      ],
      [{ id: 'f1' }, { id: 'f2' }],
      agora,
    );
    expect(m.pctEm24h).toBe(50);
    expect(m.totalFiscais).toBe(2);
    expect(m.fiscaisAtivosSemana).toBe(1);
    expect(m.porTipoSemana).toEqual({ OCORRENCIA: 1, ADVERTENCIA: 1, ELOGIO: 1 });
  });

  it('sem registros não divide por zero', () => {
    expect(metricasPiloto([], [], agora)).toEqual({ pctEm24h: 0, porTipoSemana: {}, fiscaisAtivosSemana: 0, totalFiscais: 0, totalPrazo: 0 });
  });

  it('fora da semana não conta como ativo', () => {
    const m = metricasPiloto([reg('ANOTACAO', '2026-11-20T10:00', '2026-11-20T10:05')], [{ id: 'f1' }], agora);
    expect(m.fiscaisAtivosSemana).toBe(0);
    expect(m.porTipoSemana).toEqual({});
  });
});
