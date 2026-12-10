import { cpfValido, normalizarCpf } from './cpf';
import { semAcento } from './texto';

export type NovoColaborador = {
  nome: string;
  cpf?: string;
  matricula?: string;
  funcao: string;
  posto?: string;
  escala?: string;
  situacao?: string;
  telefone?: string;
  endereco?: string;
  dataNascimento?: Date;
  admissao?: Date;
  salarioCentavos?: number;
  rg?: string;
  ctps?: string;
  pis?: string;
  clienteRegistro?: string;
};
export type ErroLinha = { linha: number; motivo: string };

/** Colaborador já cadastrado, como a importação precisa dele para achar e comparar. */
export type Existente = {
  id: string;
  nome: string;
  nomeBusca: string;
  cpf: string | null;
  matricula: string | null;
  funcao: string;
  posto: string | null;
  escala: string | null;
  situacao: string;
  telefone: string | null;
  endereco: string | null;
  dataNascimento: Date | null;
  admissao: Date | null;
  salarioCentavos: number | null;
  rg: string | null;
  ctps: string | null;
  pis: string | null;
  clienteRegistro: string | null;
};

export type Atualizacao = {
  linha: number;
  id: string;
  nomeAtual: string;
  /** Só os campos que mudam. */
  dados: Partial<NovoColaborador>;
  campos: string[];
};

type Campo = Exclude<keyof NovoColaborador, 'salarioCentavos'> | 'salario' | 'nomeNoSistema';

const SINONIMOS: Record<string, Campo> = {
  nome: 'nome', nomecompleto: 'nome', colaborador: 'nome', funcionario: 'nome',
  cpf: 'cpf',
  matricula: 'matricula', cod: 'matricula', chapa: 'matricula',
  funcao: 'funcao', cargo: 'funcao', fun: 'funcao',
  escala: 'escala', turno: 'escala',
  situacao: 'situacao', status: 'situacao',
  posto: 'posto', local: 'posto', lotacao: 'posto',
  telefone: 'telefone', celular: 'telefone', fone: 'telefone',
  endereco: 'endereco',
  datanascimento: 'dataNascimento', nascimento: 'dataNascimento', datadenascimento: 'dataNascimento', datanasc: 'dataNascimento',
  admissao: 'admissao', dataadmissao: 'admissao', datadeadmissao: 'admissao',
  nomenosistema: 'nomeNoSistema', nomeanterior: 'nomeNoSistema',
  salario: 'salario', salariobase: 'salario',
  rg: 'rg', identidade: 'rg',
  ctps: 'ctps', carteiradetrabalho: 'ctps',
  pis: 'pis', pispasep: 'pis', nit: 'pis',
  clientenoregistro: 'clienteRegistro', clienteregistro: 'clienteRegistro', tomador: 'clienteRegistro', cliente: 'clienteRegistro',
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

const ROTULOS: Record<keyof NovoColaborador, string> = {
  nome: 'nome', cpf: 'CPF', matricula: 'matrícula', funcao: 'função', posto: 'posto', escala: 'escala',
  situacao: 'situação', telefone: 'telefone', endereco: 'endereço', dataNascimento: 'nascimento', admissao: 'admissão',
  salarioCentavos: 'salário', rg: 'RG', ctps: 'CTPS', pis: 'PIS', clienteRegistro: 'cliente do registro',
};

/** "1977.73", "1.977,73", "R$ 1.977,73" → centavos. */
export function lerSalario(v: string): number | null {
  let t = v.replace(/[R$\s]/g, '');
  if (!t) return null;
  if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.');
  else t = t.replace(/,/g, '');
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

/** Campos da linha que mudam o cadastro. Vazio na planilha nunca apaga o que já existe. */
function diferencas(e: Existente, n: NovoColaborador) {
  const dados: Partial<NovoColaborador> = {};
  for (const k of Object.keys(ROTULOS) as (keyof NovoColaborador)[]) {
    const novo = n[k];
    if (novo === undefined || novo === '') continue;
    const atual = e[k];
    const igual = novo instanceof Date ? atual instanceof Date && atual.getTime() === novo.getTime() : atual === novo;
    if (!igual) (dados as Record<string, unknown>)[k] = novo;
  }
  return { dados, campos: Object.keys(dados).map((k) => ROTULOS[k as keyof NovoColaborador]) };
}

type Opcoes = {
  /** Número, na planilha, da primeira linha de dados (padrão 2: cabeçalho na linha 1). */
  primeiraLinha?: number;
};

/**
 * Valida as linhas da planilha e separa quem é novo de quem já está cadastrado.
 *
 * Quem já está cadastrado é achado pelo CPF, depois pela matrícula, depois (só entre
 * cadastros ainda sem CPF) pelo "nome no sistema" ou pelo próprio nome. Nesses casos a
 * linha atualiza o cadastro em vez de duplicar. Sem CPF, a chave é o nome e um nome que
 * já existe é recusado (pode ser homônimo).
 */
export function analisarPlanilha(linhas: Record<string, unknown>[], existentes: Existente[] = [], opcoes: Opcoes = {}) {
  const { primeiraLinha = 2 } = opcoes;
  const validas: NovoColaborador[] = [];
  const atualizacoes: Atualizacao[] = [];
  const erros: ErroLinha[] = [];
  let semAlteracao = 0;

  const porCpf = new Map(existentes.flatMap((e) => (e.cpf ? [[e.cpf, e] as const] : [])));
  const porMatricula = new Map(existentes.flatMap((e) => (e.matricula ? [[e.matricula, e] as const] : [])));
  const porNome = new Map<string, Existente[]>();
  for (const e of existentes) porNome.set(e.nomeBusca, [...(porNome.get(e.nomeBusca) ?? []), e]);

  const cpfsVistos = new Map<string, number>();
  const matriculasVistas = new Map<string, number>();
  const nomesVistos = new Map<string, number>();
  const alvosVistos = new Map<string, number>();

  linhas.forEach((bruta, i) => {
    const linha = i + primeiraLinha;
    const l: Partial<Record<Campo, string>> = {};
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
      if (cpfsVistos.has(cpf)) return erro(`CPF repetido na planilha (já está na linha ${cpfsVistos.get(cpf)})`);
      cpfsVistos.set(cpf, linha);
    }
    const matricula = l.matricula ? l.matricula.replace(/\.0+$/, '').trim() : undefined;
    if (matricula) {
      if (matriculasVistas.has(matricula)) return erro(`Matrícula repetida na planilha (já está na linha ${matriculasVistas.get(matricula)})`);
      matriculasVistas.set(matricula, linha);
    }
    if (!l.funcao) return erro('Função não informada');

    const datas: { dataNascimento?: Date; admissao?: Date } = {};
    for (const [campo, rotulo] of [['dataNascimento', 'nascimento'], ['admissao', 'admissão']] as const) {
      if (!l[campo]) continue;
      const d = lerData(l[campo]);
      if (!d) return erro(`Data de ${rotulo} inválida (use dd/mm/aaaa)`);
      datas[campo] = d;
    }

    let salarioCentavos: number | undefined;
    if (l.salario) {
      const c = lerSalario(l.salario);
      if (c === null) return erro('Salário inválido');
      salarioCentavos = c;
    }
    const doc = (v?: string) => v?.replace(/\s+/g, ' ').trim() || undefined;

    const novo: NovoColaborador = {
      nome,
      cpf,
      matricula,
      funcao: l.funcao,
      posto: l.posto || undefined,
      escala: l.escala || undefined,
      situacao: l.situacao || undefined,
      telefone: l.telefone || undefined,
      endereco: l.endereco || undefined,
      ...datas,
      salarioCentavos,
      rg: doc(l.rg),
      ctps: doc(l.ctps),
      pis: doc(l.pis),
      clienteRegistro: doc(l.clienteRegistro),
    };

    // quem já está cadastrado?
    let alvo: Existente | undefined = (cpf && porCpf.get(cpf)) || (matricula && porMatricula.get(matricula)) || undefined;
    if (!alvo && cpf) {
      // "nome no sistema" primeiro; se ninguém tem esse nome, tenta o próprio nome; senão, é novo
      for (const n of [l.nomeNoSistema, nome]) {
        if (!n || alvo) continue;
        const candidatos = (porNome.get(semAcento(n.replace(/\s+/g, ' '))) ?? []).filter((e) => !e.cpf);
        if (candidatos.length > 1) return erro('Há mais de um cadastro sem CPF com este nome. Atualize pelo prontuário.');
        alvo = candidatos[0];
      }
    }
    if (alvo) {
      if (cpf && alvo.cpf && alvo.cpf !== cpf) return erro('A matrícula pertence a outro CPF já cadastrado');
      if (matricula && alvo.matricula && alvo.matricula !== matricula) return erro('O CPF já está cadastrado com outra matrícula');
      if (alvosVistos.has(alvo.id)) return erro(`Esta linha e a linha ${alvosVistos.get(alvo.id)} apontam para o mesmo cadastro`);
      alvosVistos.set(alvo.id, linha);
      const { dados, campos } = diferencas(alvo, novo);
      if (!campos.length) semAlteracao++;
      else atualizacoes.push({ linha, id: alvo.id, nomeAtual: alvo.nome, dados, campos });
      return;
    }

    if (!cpf) {
      if (nomesVistos.has(chaveNome)) return erro(`Nome repetido na planilha (já está na linha ${nomesVistos.get(chaveNome)})`);
      nomesVistos.set(chaveNome, linha);
      if (porNome.has(chaveNome)) return erro('Já existe colaborador com este nome. Informe o CPF para diferenciar.');
    }
    validas.push(novo);
  });
  return { validas, atualizacoes, semAlteracao, erros };
}

/** Índice da linha de cabeçalho: a primeira, entre as 10 iniciais, com coluna de nome e outra reconhecida. */
export function acharCabecalho(grade: unknown[][]): number {
  for (let i = 0; i < Math.min(grade.length, 10); i++) {
    const campos = (grade[i] ?? []).map((c) => chave(String(c ?? ''))).filter(Boolean);
    if (campos.includes('nome') && campos.length >= 2) return i;
  }
  return 0;
}
