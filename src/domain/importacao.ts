import { cpfValido, normalizarCpf } from './cpf';
import { semAcento } from './texto';

export type NovoColaborador = {
  nome: string;
  cpf?: string;
  funcao: string;
  posto?: string;
  escala?: string;
  situacao?: string;
  telefone?: string;
  endereco?: string;
  dataNascimento?: Date;
};
export type ErroLinha = { linha: number; motivo: string };

const SINONIMOS: Record<string, keyof NovoColaborador> = {
  nome: 'nome', nomecompleto: 'nome', colaborador: 'nome', funcionario: 'nome',
  cpf: 'cpf',
  funcao: 'funcao', cargo: 'funcao', fun: 'funcao',
  escala: 'escala', turno: 'escala',
  situacao: 'situacao', status: 'situacao',
  posto: 'posto', local: 'posto', lotacao: 'posto',
  telefone: 'telefone', celular: 'telefone', fone: 'telefone',
  endereco: 'endereco',
  datanascimento: 'dataNascimento', nascimento: 'dataNascimento', datadenascimento: 'dataNascimento',
};

const chave = (k: string) => SINONIMOS[semAcento(k).replace(/[^a-z]/g, '')];

function lerData(v: string): Date | null {
  let d: number, m: number, a: number;
  let r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
  if (r) [d, m, a] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else if ((r = /^(\d{4})-(\d{2})-(\d{2})/.exec(v))) [a, m, d] = [Number(r[1]), Number(r[2]), Number(r[3])];
  else return null;
  const data = new Date(Date.UTC(a, m - 1, d));
  return data.getUTCDate() === d && data.getUTCMonth() === m - 1 && a > 1900 ? data : null;
}

type Opcoes = {
  /** Nomes já cadastrados, em minúsculas e sem acento (para quem vem sem CPF). */
  nomesExistentes?: Set<string>;
  /** Número, na planilha, da primeira linha de dados (padrão 2: cabeçalho na linha 1). */
  primeiraLinha?: number;
};

/**
 * Valida as linhas da planilha. CPF é opcional (a planilha de chamada não tem):
 * com CPF, ele é a chave contra duplicados; sem CPF, a chave é o nome.
 */
export function analisarPlanilha(linhas: Record<string, unknown>[], cpfsExistentes: Set<string>, opcoes: Opcoes = {}) {
  const { nomesExistentes = new Set<string>(), primeiraLinha = 2 } = opcoes;
  const validas: NovoColaborador[] = [];
  const erros: ErroLinha[] = [];
  const vistos = new Map<string, number>();
  const nomesVistos = new Map<string, number>();

  linhas.forEach((bruta, i) => {
    const linha = i + primeiraLinha;
    const l: Partial<Record<keyof NovoColaborador, string>> = {};
    for (const [k, v] of Object.entries(bruta)) {
      const campo = chave(k);
      if (campo) l[campo] = String(v ?? '').trim();
    }
    if (!Object.values(l).some(Boolean)) return;

    const erro = (motivo: string) => erros.push({ linha, motivo });
    const nome = (l.nome ?? '').replace(/\s+/g, ' ').trim();
    if (nome.length < 3) return erro('Nome não informado');
    const chaveNome = semAcento(nome);
    let cpf: string | undefined;
    if (l.cpf) {
      cpf = normalizarCpf(l.cpf);
      if (!cpfValido(cpf)) return erro('CPF inválido');
      if (vistos.has(cpf)) return erro(`CPF repetido na planilha (já está na linha ${vistos.get(cpf)})`);
      vistos.set(cpf, linha);
      if (cpfsExistentes.has(cpf)) return erro('CPF já cadastrado no sistema');
    } else {
      if (nomesVistos.has(chaveNome)) return erro(`Nome repetido na planilha (já está na linha ${nomesVistos.get(chaveNome)})`);
      nomesVistos.set(chaveNome, linha);
      if (nomesExistentes.has(chaveNome)) return erro('Já existe colaborador com este nome. Informe o CPF para diferenciar.');
    }
    if (!l.funcao) return erro('Função não informada');
    let dataNascimento: Date | undefined;
    if (l.dataNascimento) {
      const d = lerData(l.dataNascimento);
      if (!d) return erro('Data de nascimento inválida (use dd/mm/aaaa)');
      dataNascimento = d;
    }
    validas.push({
      nome,
      cpf,
      funcao: l.funcao,
      posto: l.posto || undefined,
      escala: l.escala || undefined,
      situacao: l.situacao || undefined,
      telefone: l.telefone || undefined,
      endereco: l.endereco || undefined,
      dataNascimento,
    });
  });
  return { validas, erros };
}

/** Índice da linha de cabeçalho: a primeira, entre as 10 iniciais, com coluna de nome e outra reconhecida. */
export function acharCabecalho(grade: unknown[][]): number {
  for (let i = 0; i < Math.min(grade.length, 10); i++) {
    const campos = (grade[i] ?? []).map((c) => chave(String(c ?? ''))).filter(Boolean);
    if (campos.includes('nome') && campos.length >= 2) return i;
  }
  return 0;
}
