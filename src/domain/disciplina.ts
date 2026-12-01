import type { TipoRegistro } from '@prisma/client';

export type Historico = { ocorrencias: number; advertencias: number; suspensoes: number; ultimo?: { tipo: TipoRegistro; dataFato: Date } };
export type Passo = 'ORIENTACAO' | 'ADVERTENCIA' | 'SUSPENSAO' | 'AVALIAR_RH';

export const ROTULO_PASSO: Record<Passo, string> = {
  ORIENTACAO: 'Orientação verbal registrada',
  ADVERTENCIA: 'Advertência escrita',
  SUSPENSAO: 'Suspensão',
  AVALIAR_RH: 'Avaliação do RH (já houve suspensão)',
};

const DISCIPLINARES: TipoRegistro[] = ['OCORRENCIA', 'ADVERTENCIA', 'SUSPENSAO'];

export function historicoDisciplinar(registros: { tipo: TipoRegistro; dataFato: Date; corrigido: boolean }[]): Historico {
  const validos = registros.filter((r) => !r.corrigido && DISCIPLINARES.includes(r.tipo));
  const conta = (t: TipoRegistro) => validos.filter((r) => r.tipo === t).length;
  const ultimo = [...validos].sort((a, b) => b.dataFato.getTime() - a.dataFato.getTime())[0];
  return {
    ocorrencias: conta('OCORRENCIA'),
    advertencias: conta('ADVERTENCIA'),
    suspensoes: conta('SUSPENSAO'),
    ultimo: ultimo && { tipo: ultimo.tipo, dataFato: ultimo.dataFato },
  };
}

export function proximoPassoSugerido(h: Pick<Historico, 'ocorrencias' | 'advertencias' | 'suspensoes'>): Passo {
  if (h.suspensoes > 0) return 'AVALIAR_RH';
  if (h.advertencias > 0) return 'SUSPENSAO';
  if (h.ocorrencias > 0) return 'ADVERTENCIA';
  return 'ORIENTACAO';
}

type Assinaturas = { assinatura?: string; recusouAssinar: boolean; testemunhas?: { nome: string; assinatura: string }[] };

export function validarAssinaturas(d: Assinaturas): string | null {
  const ok = (s?: string) => !!s && s.startsWith('data:image/png;base64,') && s.length > 'data:image/png;base64,'.length;
  if (!d.recusouAssinar) {
    return ok(d.assinatura) ? null : 'Colete a assinatura do colaborador na tela ou marque que ele se recusou a assinar.';
  }
  const t = (d.testemunhas ?? []).filter((x) => x.nome.trim().length >= 3 && ok(x.assinatura));
  return t.length === 2 ? null : 'Quando o colaborador se recusa a assinar, são necessárias 2 testemunhas com nome e assinatura.';
}

export function textoModeloAdvertencia(d: { nome: string; codigo: string; posto: string | null; data: string }): string {
  return (
    `Pelo presente, fica o(a) colaborador(a) ${d.nome}, código ${d.codigo}, advertido(a) pelo seguinte fato ` +
    `ocorrido em ${d.data}, no posto ${d.posto ?? '(informar posto)'}: (descreva o fato). ` +
    'A reincidência poderá acarretar penalidades mais severas, conforme a legislação trabalhista.'
  );
}
