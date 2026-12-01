import { describe, it, expect } from 'vitest';
import { cpfValido, normalizarCpf } from '@/domain/cpf';

describe('cpf', () => {
  it('aceita CPF válido com máscara', () => expect(cpfValido('529.982.247-25')).toBe(true));
  it('rejeita dígitos repetidos', () => expect(cpfValido('111.111.111-11')).toBe(false));
  it('rejeita dígito verificador errado', () => expect(cpfValido('529.982.247-24')).toBe(false));
  it('rejeita tamanho errado', () => expect(cpfValido('1234')).toBe(false));
  it('normaliza', () => expect(normalizarCpf('529.982.247-25')).toBe('52998224725'));
});
