import { describe, it, expect } from 'vitest';
import { proximoCodigo } from '@/domain/codigo';

describe('proximoCodigo', () => {
  it('começa em 0001', () => expect(proximoCodigo(2027, null)).toBe('COL-2027-0001'));
  it('incrementa', () => expect(proximoCodigo(2027, 'COL-2027-0041')).toBe('COL-2027-0042'));
  it('reinicia no ano novo', () => expect(proximoCodigo(2028, 'COL-2027-0090')).toBe('COL-2028-0001'));
});
