import { cpfValido, normalizarCpf } from './cpf';
import { semAcento } from './texto';

export type NovoColaborador = {
  nome: string;
  cpf: string;
  funcao: string;
  posto?: string;
  telefone?: string;
  endereco?: string;
  dataNascimento?: Date;
};
export type ErroLinha = { linha: number; motivo: string };

const SINONIMOS: Record<string, keyof NovoColaborador> = {
  nome: 'nome', nomecompleto: 'nome', colaborador: 'nome', funcionario: 'nome',
  cpf: 'cpf',
  funcao: 'funcao', cargo: 'funcao',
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

/** Valida as linhas da planilha. A linha 1 é o cabeçalho, então a primeira linha de dados é a 2. */
export function analisarPlanilha(linhas: Record<string, unknown>[], cpfsExistentes: Set<string>) {
  const validas: NovoColaborador[] = [];
  const erros: ErroLinha[] = [];
  const vistos = new Map<string, number>();

  linhas.forEach((bruta, i) => {
    const linha = i + 2;
    const l: Partial<Record<keyof NovoColaborador, string>> = {};
    for (const [k, v] of Object.entries(bruta)) {
      const campo = chave(k);
      if (campo) l[campo] = String(v ?? '').trim();
    }
    if (!Object.values(l).some(Boolean)) return;

    const erro = (motivo: string) => erros.push({ linha, motivo });
    if (!l.nome || l.nome.length < 3) return erro('Nome não informado');
    const cpf = normalizarCpf(l.cpf ?? '');
    if (!cpfValido(cpf)) return erro('CPF inválido');
    if (vistos.has(cpf)) return erro(`CPF repetido na planilha (já está na linha ${vistos.get(cpf)})`);
    vistos.set(cpf, linha);
    if (cpfsExistentes.has(cpf)) return erro('CPF já cadastrado no sistema');
    if (!l.funcao) return erro('Função não informada');
    let dataNascimento: Date | undefined;
    if (l.dataNascimento) {
      const d = lerData(l.dataNascimento);
      if (!d) return erro('Data de nascimento inválida (use dd/mm/aaaa)');
      dataNascimento = d;
    }
    validas.push({
      nome: l.nome.replace(/\s+/g, ' '),
      cpf,
      funcao: l.funcao,
      posto: l.posto || undefined,
      telefone: l.telefone || undefined,
      endereco: l.endereco || undefined,
      dataNascimento,
    });
  });
  return { validas, erros };
}
