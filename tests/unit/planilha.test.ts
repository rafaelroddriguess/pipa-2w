import { it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { lerPlanilha } from '@/data/importacao';
import { analisarPlanilha } from '@/domain/importacao';

it('lê .xlsx com data de nascimento em célula de data', async () => {
  const ws = XLSX.utils.aoa_to_sheet([
    ['Nome', 'CPF', 'Cargo', 'Nascimento'],
    ['Helena Prado', '529.982.247-25', 'Recepcionista', new Date(Date.UTC(1988, 3, 12))],
  ], { cellDates: true, dateNF: 'dd/mm/yyyy' });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Planilha1');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const linhas = await lerPlanilha(new File([buf], 'p.xlsx'));
  const r = analisarPlanilha(linhas, new Set());
  expect(r.erros).toEqual([]);
  expect(r.validas[0].dataNascimento?.toISOString().slice(0, 10)).toBe('1988-04-12');
});
