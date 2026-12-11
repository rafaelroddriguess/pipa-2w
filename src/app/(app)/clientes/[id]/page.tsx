import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirUsuario } from '@/auth/guard';
import { fichaCliente, type FichaCliente, type RegistroClienteVisivel } from '@/data/clientes';
import { Avatar } from '@/components/Avatar';
import { ROTULO_TIPO_CLIENTE, formatarCnpj, podeEditarCliente } from '@/domain/clientes';
import { ROTULO_PERFIL } from '@/domain/permissoes';
import { formatarDataBR, formatarDataCivil, formatarDiaBR } from '@/domain/datas';
import { formatarSalario } from '@/domain/cadastro';

const COR_TIPO: Record<string, string> = {
  RECLAMACAO: 'bg-alerta/10 text-alerta',
  ELOGIO: 'bg-marca-clara text-marca-escura',
  VISITA: 'bg-[#e6ecf7] text-[#2c4a8a]',
  ORCAMENTO: 'bg-aviso/10 text-aviso',
  CONTRATO: 'bg-aviso/10 text-aviso',
  REAJUSTE: 'bg-aviso/10 text-aviso',
  ENCERRAMENTO: 'bg-alerta/15 text-alerta',
};

export default async function Cliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string; aba?: string }> }) {
  const { id } = await params;
  const { salvo, aba } = await searchParams;
  const u = await exigirUsuario();
  const f = await fichaCliente(u, id);
  if (!f) notFound();
  const c = f.cliente;
  const verEquipe = aba === 'equipe';
  const abaLink = (nome: string, rotulo: string, ativa: boolean) => (
    <Link href={nome ? `/clientes/${id}?aba=${nome}` : `/clientes/${id}`}
      className={`flex-1 border-b-2 py-2 text-center text-sm font-medium ${ativa ? 'border-marca text-marca' : 'border-transparent text-apagado'}`}>
      {rotulo}
    </Link>
  );
  return (
    <main className="flex flex-1 flex-col bg-fundo">
      <section className="border-b border-borda bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/clientes" aria-label="Voltar" className="text-xl text-apagado">‹</Link>
          <Avatar nome={c.nome} grande />
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold">{c.nome}</h1>
            <p className="truncate text-sm text-apagado">{c.razaoSocial ?? 'Razão social não informada'}</p>
            <p className="truncate text-xs text-apagado">
              {f.equipe.length} {f.equipe.length === 1 ? 'pessoa alocada' : 'pessoas alocadas'}
              {c.efetivoContratado != null && ` de ${c.efetivoContratado} contratadas`}
              {c.situacao !== 'Ativo' && <span data-testid="situacao" className="ml-1 rounded bg-amber-100 px-1.5 text-amber-900">{c.situacao}</span>}
            </p>
          </div>
        </div>
        {podeEditarCliente(u.perfil) && (
          <div className="mt-2 flex items-center justify-between gap-2">
            {salvo ? <p className="text-sm text-marca-escura" role="status">Cliente salvo.</p> : <span />}
            <Link href={`/clientes/${id}/editar`} className="text-sm font-medium text-marca">Editar cliente</Link>
          </div>
        )}
        <Ficha c={c} />
      </section>
      <nav className="flex border-b border-borda bg-white" aria-label="Seções do cliente">
        {abaLink('', 'Linha do tempo', !verEquipe)}
        {abaLink('equipe', `Equipe (${f.equipe.length})`, verEquipe)}
      </nav>
      <div className="flex-1">
        {verEquipe ? <Equipe f={f} /> : <Linha id={id} registros={f.registros} ocultos={f.ocultos} />}
      </div>
      {!verEquipe && (
        <div className="sticky bottom-0 border-t border-borda bg-white p-3">
          <Link href={`/clientes/${id}/novo`} className="botao w-full">Novo registro</Link>
        </div>
      )}
    </main>
  );
}

function Ficha({ c }: { c: FichaCliente['cliente'] }) {
  const vazio = <span className="text-apagado">não informado</span>;
  const item = (rotulo: string, valor: React.ReactNode, largo = false) => (
    <div className={largo ? 'col-span-2' : ''}>
      <dt className="text-apagado">{rotulo}</dt>
      <dd className="text-tinta">{valor || vazio}</dd>
    </div>
  );
  const grupo = (titulo: string, filhos: React.ReactNode) => (
    <section>
      <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-apagado">{titulo}</h2>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">{filhos}</dl>
    </section>
  );
  return (
    <div className={`mt-3 grid gap-4 ${c.comercial ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`} data-testid="ficha-cliente">
      {grupo('Cadastro', <>
        {item('CNPJ', c.cnpj && formatarCnpj(c.cnpj), true)}
        {item('Endereço', c.endereco, true)}
        {item('Postos', c.postos.join(', '), true)}
      </>)}
      {grupo('Contato', <>
        {item('Nome', c.contatoNome, true)}
        {item('Telefone', c.contatoTelefone && <a className="text-marca" href={`tel:${c.contatoTelefone}`}>{c.contatoTelefone}</a>)}
        {item('E-mail', c.contatoEmail && <a className="break-all text-marca" href={`mailto:${c.contatoEmail}`}>{c.contatoEmail}</a>)}
      </>)}
      {c.comercial && grupo('Contrato', <>
        {item('Início', c.inicioContrato && formatarDataCivil(c.inicioContrato))}
        {item('Fim / renovação', c.fimContrato && formatarDataCivil(c.fimContrato))}
        {item('Próximo reajuste', c.proximoReajuste && formatarDataCivil(c.proximoReajuste))}
        {item('Valor mensal', c.valorMensalCentavos != null && formatarSalario(c.valorMensalCentavos))}
      </>)}
    </div>
  );
}

function Equipe({ f }: { f: FichaCliente }) {
  if (!f.cliente.postos.length) {
    return <p className="p-6 text-center text-apagado">Nenhum posto ligado a este cliente ainda. A gestão liga os postos em “Editar cliente”.</p>;
  }
  if (!f.equipe.length) return <p className="p-6 text-center text-apagado">Ninguém alocado nos postos deste cliente.</p>;
  const porPosto = new Map<string, typeof f.equipe>();
  for (const p of f.equipe) porPosto.set(p.posto!, [...(porPosto.get(p.posto!) ?? []), p]);
  return (
    <div className="space-y-3 p-3" data-testid="equipe">
      {[...porPosto].map(([posto, pessoas]) => (
        <section key={posto} className="overflow-hidden rounded-xl border border-borda bg-white">
          <h2 className="border-b border-borda px-4 py-2 text-sm font-medium">{posto} <span className="font-normal text-apagado">({pessoas.length})</span></h2>
          <ul className="divide-y divide-borda">
            {pessoas.map((p) => (
              <li key={p.id}>
                <Link href={`/colaboradores/${p.id}`} className="flex items-baseline justify-between gap-2 px-4 py-2 hover:bg-fundo">
                  <span className="min-w-0 truncate">{p.nome}</span>
                  <span className="shrink-0 text-xs text-apagado">
                    {p.funcao}{p.escala && ` · ${p.escala}`}
                    {p.situacao !== 'Ativo' && <span className="ml-1 rounded bg-amber-100 px-1.5 text-amber-900">{p.situacao}</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Linha({ id, registros, ocultos }: { id: string; registros: RegistroClienteVisivel[]; ocultos: number }) {
  const aviso = ocultos > 0 && (
    <p className="px-4 pt-3 text-center text-xs text-apagado">{ocultos} {ocultos === 1 ? 'registro comercial' : 'registros comerciais'} (orçamento, contrato, reajuste) visível só para a gestão.</p>
  );
  if (!registros.length) {
    return <>{aviso}<p className="p-6 text-center text-apagado">Nenhum registro ainda. Use “Novo registro” para começar a ficha do cliente.</p></>;
  }
  let diaAnterior = '';
  return (
    <>
      {aviso}
      <ol className="space-y-3 px-3 py-4" aria-label="Linha do tempo do cliente">
        {registros.map((r) => {
          const dia = formatarDiaBR(r.dataFato);
          const separador = dia !== diaAnterior;
          diaAnterior = dia;
          return (
            <li key={r.id} id={`r-${r.id}`}>
              {separador && (
                <div className="mb-2 flex justify-center">
                  <span className="rounded-full bg-white px-3 py-0.5 text-xs text-apagado shadow-sm">{dia}</span>
                </div>
              )}
              <article className={`rounded-xl border bg-white p-3 shadow-sm ${r.corrigido ? 'border-dashed border-borda opacity-70' : 'border-borda'}`}>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${COR_TIPO[r.tipo] ?? 'bg-fundo text-tinta'}`}>{ROTULO_TIPO_CLIENTE[r.tipo]}</span>
                  {r.corrigeId && <span className="text-xs text-apagado">Correção</span>}
                  {r.corrigido && <span className="text-xs font-medium text-aviso">Corrigido por registro posterior</span>}
                </div>
                <p className="whitespace-pre-wrap text-[15px] leading-snug">{r.texto}</p>
                {r.anexos.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {r.anexos.map((a) =>
                      a.mime.startsWith('image/') && !a.mime.includes('hei') ? (
                        <a key={a.id} href={`/api/anexos/${a.id}`} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={`/api/anexos/${a.id}`} alt={a.nome} className="h-24 w-24 rounded-lg border border-borda object-cover" />
                        </a>
                      ) : (
                        <a key={a.id} href={`/api/anexos/${a.id}`} target="_blank" rel="noreferrer" className="rounded-lg border border-borda px-2 py-1 text-sm text-marca underline">{a.nome}</a>
                      ),
                    )}
                  </div>
                )}
                <footer className="mt-2 flex items-center justify-between gap-2 text-xs text-apagado">
                  <span>{r.autor.nome} · {ROTULO_PERFIL[r.autor.perfil]} · {formatarDataBR(r.dataFato)}</span>
                  {r.podeCorrigir && <Link href={`/clientes/${id}/novo?corrige=${r.id}`} className="font-medium text-marca">Corrigir</Link>}
                </footer>
              </article>
            </li>
          );
        })}
      </ol>
    </>
  );
}
