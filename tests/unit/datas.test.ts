import { describe, it, expect } from 'vitest';
import { dataFatoDeInput, formatarDataBR, formatarDataCivil, paraInputLocal } from '@/domain/datas';

describe('datas em America/Sao_Paulo', () => {
  it('interpreta input como horário de São Paulo', () =>
    expect(dataFatoDeInput('2026-12-01T23:00').toISOString()).toBe('2026-12-02T02:00:00.000Z'));
  it('formata em São Paulo', () =>
    expect(formatarDataBR(new Date('2026-12-02T02:00:00Z'))).toBe('01/12/2026 23:00'));
  it('converte para valor de input', () =>
    expect(paraInputLocal(new Date('2026-12-02T02:00:00Z'))).toBe('2026-12-01T23:00'));
  it('rejeita input inválido', () => expect(() => dataFatoDeInput('ontem')).toThrow());
});

describe('formatarDataCivil', () => {
  it('não desloca nascimento/admissão gravados à meia-noite UTC para o dia anterior', () => {
    expect(formatarDataCivil(new Date(Date.UTC(1979, 8, 3)))).toBe('03/09/1979');
  });
});
