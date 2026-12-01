const PADRAO = /^COL-(\d{4})-(\d{4})$/;

/** Próximo código COL-AAAA-NNNN; a sequência reinicia a cada ano. */
export function proximoCodigo(ano: number, ultimo: string | null): string {
  let seq = 1;
  const m = ultimo ? PADRAO.exec(ultimo) : null;
  if (m && Number(m[1]) === ano) seq = Number(m[2]) + 1;
  if (seq > 9999) throw new Error('Sequência de códigos esgotada para o ano');
  return `COL-${ano}-${String(seq).padStart(4, '0')}`;
}
