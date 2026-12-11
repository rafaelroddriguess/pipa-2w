'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { SITUACOES_CLIENTE, formatarCnpj } from '@/domain/clientes';
import { salvarCadastroCliente } from '@/app/(app)/clientes/acoes';

export type ValoresCliente = {
  nome: string;
  razaoSocial: string | null;
  cnpj: string | null;
  endereco: string | null;
  contatoNome: string | null;
  contatoTelefone: string | null;
  contatoEmail: string | null;
  situacao: string;
  efetivoContratado: number | null;
  inicioContrato: Date | null;
  fimContrato: Date | null;
  proximoReajuste: Date | null;
  valorMensalCentavos: number | null;
  postos: string[];
};

const iso = (d: Date | null) => (d ? new Date(d).toISOString().slice(0, 10) : '');

/** Formulário de cadastro do cliente (só gestão). Postos: os do cliente marcados + os que ainda não têm cliente. */
export function FormCliente({ id, v, livres, marcados = [] }: {
  id?: string;
  v: ValoresCliente;
  livres: { nome: string; pessoas: number }[];
  marcados?: string[];
}) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // antes de o JavaScript carregar, o botão enviaria o formulário pela URL e o texto se perderia
  const [pronto, setPronto] = useState(false);
  useEffect(() => setPronto(true), []);
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const r = await salvarCadastroCliente(new FormData(e.currentTarget));
      if (r.ok) {
        router.push(r.url);
        router.refresh();
        return;
      }
      setErro(r.erro);
    } catch {
      setErro('Não foi possível salvar. Verifique a conexão e tente de novo.');
    } finally {
      setEnviando(false);
    }
  }
  const campo = (rotulo: string, nome: string, valor: string, extra: Record<string, unknown> = {}) => (
    <div>
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} defaultValue={valor} className="campo" {...extra} />
    </div>
  );
  const opcoes = [
    ...v.postos.map((nome) => ({ nome, pessoas: null as number | null, marcado: true })),
    ...livres.filter((l) => !v.postos.includes(l.nome)).map((l) => ({ ...l, marcado: marcados.includes(l.nome) })),
  ];
  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      {id && <input type="hidden" name="id" value={id} />}
      <section className="cartao space-y-3">
        <h2 className="font-medium">Cliente</h2>
        {campo('Nome usado no dia a dia', 'nome', v.nome, { required: true, placeholder: 'Ex.: Residencial Toscana' })}
        {campo('Razão social', 'razaoSocial', v.razaoSocial ?? '')}
        <div className="grid grid-cols-2 gap-3">
          {campo('CNPJ', 'cnpj', v.cnpj ? formatarCnpj(v.cnpj) : '', { inputMode: 'numeric' })}
          <div>
            <label className="rotulo" htmlFor="situacao">Situação</label>
            <select id="situacao" name="situacao" defaultValue={v.situacao} className="campo">
              {SITUACOES_CLIENTE.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
        </div>
        {campo('Endereço', 'endereco', v.endereco ?? '')}
      </section>
      <section className="cartao space-y-3">
        <h2 className="font-medium">Contato no cliente</h2>
        {campo('Nome e cargo', 'contatoNome', v.contatoNome ?? '', { placeholder: 'Ex.: Maria, síndica' })}
        <div className="grid grid-cols-2 gap-3">
          {campo('Telefone', 'contatoTelefone', v.contatoTelefone ?? '', { type: 'tel' })}
          {campo('E-mail', 'contatoEmail', v.contatoEmail ?? '', { type: 'email' })}
        </div>
      </section>
      <section className="cartao space-y-3">
        <h2 className="font-medium">Contrato <span className="text-sm font-normal text-apagado">(só a gestão vê)</span></h2>
        <div className="grid grid-cols-2 gap-3">
          {campo('Início', 'inicioContrato', iso(v.inicioContrato), { type: 'date' })}
          {campo('Fim / renovação', 'fimContrato', iso(v.fimContrato), { type: 'date' })}
          {campo('Próximo reajuste', 'proximoReajuste', iso(v.proximoReajuste), { type: 'date' })}
          {campo('Valor mensal (R$)', 'valorMensal', v.valorMensalCentavos != null ? (v.valorMensalCentavos / 100).toFixed(2).replace('.', ',') : '', { inputMode: 'decimal' })}
          {campo('Efetivo contratado (pessoas)', 'efetivoContratado', v.efetivoContratado?.toString() ?? '', { inputMode: 'numeric' })}
        </div>
        <p className="text-xs text-apagado">O efetivo contratado aparece para RH e fiscais, para comparar com a equipe alocada. Datas e valor, não.</p>
      </section>
      <section className="cartao space-y-2">
        <h2 className="font-medium">Postos deste cliente</h2>
        <p className="text-xs text-apagado">Quem tiver um destes postos no cadastro aparece na equipe do cliente. Um posto só pode pertencer a um cliente.</p>
        {opcoes.length > 0 && (
          <fieldset className="max-h-72 space-y-1 overflow-y-auto">
            <legend className="sr-only">Postos</legend>
            {opcoes.map((o) => (
              <label key={o.nome} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="postos" value={o.nome} defaultChecked={o.marcado} />
                <span>{o.nome}</span>
                {o.pessoas != null && <span className="text-xs text-apagado">{o.pessoas} {o.pessoas === 1 ? 'pessoa' : 'pessoas'}</span>}
              </label>
            ))}
          </fieldset>
        )}
        {campo('Outro nome de posto', 'postoExtra', '', { placeholder: 'Se ainda não há ninguém nele. Separe por vírgula.' })}
      </section>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="botao w-full" type="submit" disabled={!pronto || enviando}>{enviando ? 'Salvando…' : 'Salvar cliente'}</button>
    </form>
  );
}
