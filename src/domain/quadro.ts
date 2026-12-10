import { formatInTimeZone } from 'date-fns-tz';
import { FUSO } from './datas';
import { semAcento } from './texto';

/** O que o quadro da tela inicial precisa de cada colaborador. */
export type ParaQuadro = {
  id: string;
  nome: string;
  posto: string | null;
  situacao: string;
  dataNascimento: Date | null;
  admissao: Date | null;
};

export type Experiencia = ParaQuadro & { fim45: Date; fim90: Date; diasParaVencer: number };

const DIA = 86_400_000;

/** "Hoje" em Brasília, como data civil à meia-noite UTC (mesmo formato de nascimento e admissão). */
export function hojeCivil(agora = new Date()): Date {
  const [a, m, d] = formatInTimeZone(agora, FUSO, 'yyyy-MM-dd').split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d));
}

/** Próximo aniversário (hoje conta), como data civil. 29/02 cai em 28/02 nos anos comuns. */
function proximoAniversario(nasc: Date, hoje: Date): Date {
  const no = (ano: number) => {
    const d = new Date(Date.UTC(ano, nasc.getUTCMonth(), nasc.getUTCDate()));
    return d.getUTCMonth() === nasc.getUTCMonth() ? d : new Date(Date.UTC(ano, nasc.getUTCMonth() + 1, 0));
  };
  const este = no(hoje.getUTCFullYear());
  return este < hoje ? no(hoje.getUTCFullYear() + 1) : este;
}

const tem = (situacao: string, trecho: string) => semAcento(situacao).includes(trecho);

/**
 * Resumo da equipe para a tela inicial.
 * Experiência: contrato de até 90 dias (CLT art. 445); o prazo de 45 dias só vale se o
 * contrato for 45 + 45, por isso aparece como referência.
 */
export function montarQuadro(colaboradores: ParaQuadro[], agora = new Date()) {
  const hoje = hojeCivil(agora);
  const porNome = (a: ParaQuadro, b: ParaQuadro) => a.nome.localeCompare(b.nome, 'pt-BR');

  const aniversarios = colaboradores
    .filter((c) => c.dataNascimento && !tem(c.situacao, 'deslig'))
    .map((c) => ({ ...c, dia: proximoAniversario(c.dataNascimento!, hoje) }))
    .map((c) => ({ ...c, emDias: Math.round((c.dia.getTime() - hoje.getTime()) / DIA) }))
    .filter((c) => c.emDias <= 7)
    .sort((a, b) => a.emDias - b.emDias || porNome(a, b));

  const experiencia: Experiencia[] = colaboradores
    .filter((c) => c.admissao && !tem(c.situacao, 'deslig'))
    .map((c) => {
      const fim45 = new Date(c.admissao!.getTime() + 44 * DIA);
      const fim90 = new Date(c.admissao!.getTime() + 89 * DIA);
      const proximo = fim45 >= hoje ? fim45 : fim90;
      return { ...c, fim45, fim90, diasParaVencer: Math.round((proximo.getTime() - hoje.getTime()) / DIA) };
    })
    .filter((c) => c.fim90 >= hoje && c.admissao! <= hoje)
    .sort((a, b) => a.diasParaVencer - b.diasParaVencer || porNome(a, b));

  const ativos = colaboradores.filter((c) => !tem(c.situacao, 'deslig'));
  return {
    total: ativos.length,
    aniversariantesHoje: aniversarios.filter((c) => c.emDias === 0),
    aniversariantesSemana: aniversarios.filter((c) => c.emDias > 0),
    experiencia,
    afastados: ativos.filter((c) => tem(c.situacao, 'afast')).sort(porNome),
    avisoPrevio: ativos.filter((c) => tem(c.situacao, 'aviso')).sort(porNome),
    admitidos30dias: ativos.filter((c) => c.admissao && hoje.getTime() - c.admissao.getTime() < 30 * DIA && c.admissao <= hoje).length,
    semPosto: ativos.filter((c) => !c.posto).length,
  };
}
