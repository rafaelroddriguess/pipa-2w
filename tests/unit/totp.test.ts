import { describe, it, expect } from 'vitest';
import { novoSegredo, conferirCodigo, gerarCodigo } from '@/auth/totp';
import { senhaForte } from '@/auth/senha';

describe('totp', () => {
  it('aceita o código atual e recusa outro', () => {
    const s = novoSegredo();
    const c = gerarCodigo(s);
    expect(conferirCodigo(s, c)).toBe(true);
    expect(conferirCodigo(s, c === '000000' ? '111111' : '000000')).toBe(false);
  });
  it('senha forte', () => {
    expect(senhaForte('curta1')).toBe(false);
    expect(senhaForte('semnumeroaqui')).toBe(false);
    expect(senhaForte('Pipa2026segura')).toBe(true);
  });
});
