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
  const { linhas, primeiraLinha } = await lerPlanilha(new File([buf], 'p.xlsx'));
  expect(primeiraLinha).toBe(2);
  const r = analisarPlanilha(linhas, new Set());
  expect(r.erros).toEqual([]);
  expect(r.validas[0].dataNascimento?.toISOString().slice(0, 10)).toBe('1988-04-12');
});

it('lê planilha de chamada com título antes do cabeçalho e numera as linhas como no Excel', async () => {
  const ws = XLSX.utils.aoa_to_sheet([
    ['', ' CHAMADA  - ATIVOS  '],
    ['', 'FUNCIONÁRIO', 'POSTO', 'FUN.', 'Escala', 'TELEFONE', '21', '22'],
    ['1', 'Ana Lima', 'Aurora', 'ZEL.', '6x1 - diurno', '(47) 99999-0000', '', 'F'],
    ['2', 'Bia Souza', 'Aurora', '', '', '', '', ''],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'FEV MAR');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const { linhas, primeiraLinha } = await lerPlanilha(new File([buf], 'c.xlsx'));
  expect(primeiraLinha).toBe(3);
  const r = analisarPlanilha(linhas, new Set(), { primeiraLinha });
  expect(r.validas).toEqual([expect.objectContaining({ nome: 'Ana Lima', funcao: 'ZEL.', escala: '6x1 - diurno', telefone: '(47) 99999-0000' })]);
  expect(r.erros).toEqual([{ linha: 4, motivo: 'Função não informada' }]);
});
