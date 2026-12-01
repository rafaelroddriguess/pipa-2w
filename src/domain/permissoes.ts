import type { Perfil, TipoRegistro } from '@prisma/client';

export type { Perfil, TipoRegistro };

export const TIPOS: TipoRegistro[] = [
  'ANOTACAO', 'OCORRENCIA', 'ADVERTENCIA', 'SUSPENSAO', 'ELOGIO',
  'TREINAMENTO', 'MUDANCA_POSTO', 'DOCUMENTO', 'ATESTADO',
];

export const ROTULO_TIPO: Record<TipoRegistro, string> = {
  ANOTACAO: 'Anotação',
  OCORRENCIA: 'Ocorrência',
  ADVERTENCIA: 'Advertência',
  SUSPENSAO: 'Suspensão',
  ELOGIO: 'Elogio',
  TREINAMENTO: 'Treinamento',
  MUDANCA_POSTO: 'Mudança de posto',
  DOCUMENTO: 'Documento',
  ATESTADO: 'Atestado',
};

export const ROTULO_PERFIL: Record<Perfil, string> = { GESTAO: 'Gestão', RH: 'RH', FISCAL: 'Fiscal' };

const TIPOS_RESTRITOS: TipoRegistro[] = ['DOCUMENTO', 'ATESTADO'];
const CRIACAO_FISCAL: TipoRegistro[] = ['ANOTACAO', 'OCORRENCIA', 'ADVERTENCIA', 'ELOGIO'];

export function podeCriar(perfil: Perfil, tipo: TipoRegistro): boolean {
  return perfil === 'FISCAL' ? CRIACAO_FISCAL.includes(tipo) : true;
}

export function podeVerConteudo(perfil: Perfil, tipo: TipoRegistro): boolean {
  return perfil === 'FISCAL' ? !TIPOS_RESTRITOS.includes(tipo) : true;
}

export function podeVerDadosPessoais(perfil: Perfil): boolean {
  return perfil !== 'FISCAL';
}

export function podeAdministrar(perfil: Perfil): boolean {
  return perfil !== 'FISCAL';
}

export function tiposCriaveis(perfil: Perfil): TipoRegistro[] {
  return TIPOS.filter((t) => podeCriar(perfil, t));
}

export function ocultarRegistro<T extends { tipo: TipoRegistro; texto: string; anexos: unknown[] }>(
  perfil: Perfil,
  r: T,
): T & { restrito: boolean } {
  if (podeVerConteudo(perfil, r.tipo)) return { ...r, restrito: false };
  return { ...r, texto: '', anexos: [], restrito: true };
}
