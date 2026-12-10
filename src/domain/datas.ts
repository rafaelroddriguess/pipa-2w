import { fromZonedTime, formatInTimeZone } from 'date-fns-tz';

export const FUSO = 'America/Sao_Paulo';

/** Valor de <input type="datetime-local"> (yyyy-MM-ddTHH:mm), interpretado em São Paulo. */
export function dataFatoDeInput(valor: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) throw new Error('Data inválida');
  const d = fromZonedTime(valor, FUSO);
  if (Number.isNaN(d.getTime())) throw new Error('Data inválida');
  return d;
}

export function formatarDataBR(d: Date): string {
  return formatInTimeZone(d, FUSO, 'dd/MM/yyyy HH:mm');
}

export function formatarDiaBR(d: Date): string {
  return formatInTimeZone(d, FUSO, 'dd/MM/yyyy');
}

/**
 * Datas civis (nascimento, admissão) são gravadas à meia-noite UTC, sem hora.
 * Formatar no fuso de Brasília as joga para o dia anterior; por isso, UTC.
 */
export function formatarDataCivil(d: Date): string {
  return formatInTimeZone(d, 'UTC', 'dd/MM/yyyy');
}

export function paraInputLocal(d: Date): string {
  return formatInTimeZone(d, FUSO, "yyyy-MM-dd'T'HH:mm");
}
