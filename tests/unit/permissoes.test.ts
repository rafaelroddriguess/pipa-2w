import { describe, it, expect } from 'vitest';
import {
  podeCriar,
  podeVerConteudo,
  podeVerDadosPessoais,
  podeAdministrar,
  ocultarRegistro,
  TIPOS,
} from '@/domain/permissoes';

describe('permissões', () => {
  it('fiscal cria só anotação, ocorrência, advertência e elogio', () => {
    const permitidos = TIPOS.filter((t) => podeCriar('FISCAL', t));
    expect(permitidos.sort()).toEqual(['ADVERTENCIA', 'ANOTACAO', 'ELOGIO', 'OCORRENCIA']);
    expect(podeCriar('FISCAL', 'SUSPENSAO')).toBe(false);
  });

  it('RH e gestão criam todos os tipos', () => {
    for (const t of TIPOS) {
      expect(podeCriar('RH', t)).toBe(true);
      expect(podeCriar('GESTAO', t)).toBe(true);
    }
  });

  it('fiscal não vê conteúdo de documento e atestado', () => {
    expect(podeVerConteudo('FISCAL', 'ATESTADO')).toBe(false);
    expect(podeVerConteudo('FISCAL', 'DOCUMENTO')).toBe(false);
    expect(podeVerConteudo('FISCAL', 'OCORRENCIA')).toBe(true);
    expect(podeVerConteudo('RH', 'ATESTADO')).toBe(true);
    expect(podeVerConteudo('GESTAO', 'DOCUMENTO')).toBe(true);
  });

  it('dados pessoais e administração só para RH e gestão', () => {
    expect(podeVerDadosPessoais('FISCAL')).toBe(false);
    expect(podeVerDadosPessoais('RH')).toBe(true);
    expect(podeAdministrar('FISCAL')).toBe(false);
    expect(podeAdministrar('GESTAO')).toBe(true);
  });

  it('oculta registro restrito para fiscal', () => {
    const r = { tipo: 'ATESTADO' as const, texto: 'CID X', anexos: [{ id: 'a' }] };
    expect(ocultarRegistro('FISCAL', r)).toEqual({ tipo: 'ATESTADO', texto: '', anexos: [], restrito: true });
    expect(ocultarRegistro('RH', r)).toEqual({ ...r, restrito: false });
  });
});
