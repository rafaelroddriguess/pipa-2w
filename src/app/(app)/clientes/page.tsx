import Link from 'next/link';
import { exigirUsuario } from '@/auth/guard';
import { buscarClientes, dadosQuadroClientes, postosSemCliente } from '@/data/clientes';
import { ROTULO_TIPO_CLIENTE, montarQuadroClientes, podeEditarCliente, podeVerComercial } from '@/domain/clientes';
import { formatarDataCivil, formatarDiaBR } from '@/domain/datas';
import { hojeCivil } from '@/domain/quadro';
import { Avatar } from '@/components/Avatar';
import type { Perfil } from '@prisma/client';

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await exigirUsuario();
  const { q } = await searchParams;
  const busca = q?.trim();
  return (
    <main>
      <form className="flex gap-2 border-b border-borda bg-white px-4 py-2" role="search">
        <input className="campo bg-fundo" type="search" name="q" defaultValue={q} aria-label="Buscar cliente"
          placeholder="Nome, razão social, CNPJ ou posto" />
        {podeEditarCliente(u.perfil) && <Link href="/clientes/novo" className="botao shrink-0">Novo</Link>}
      </form>
      {busca ? <Resultado perfil={u.perfil} busca={busca} /> : <Quadro perfil={u.perfil} />}
    </main>
  );
}

async function Resultado({ perfil, busca }: { perfil: Perfil; busca: string }) {
  const itens = await buscarClientes(perfil, busca);
  if (!itens.length) return <p className="p-6 text-center text-apagado">Nenhum cliente encontrado.</p>;
  return (
    <>
      <p className="px-4 pt-2 text-xs text-apagado" data-testid="total">{itens.length} {itens.length === 1 ? 'cliente' : 'clientes'}</p>
      <ul className="divide-y divide-borda" aria-label="Clientes">
        {itens.map((c) => (
          <li key={c.id}>
            <Link href={`/clientes/${c.id}`} className="flex gap-3 px-4 py-3 hover:bg-fundo">
              <Avatar nome={c.nome} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-medium">{c.nome}</span>
                  {c.ultimo && <span className="shrink-0 text-xs text-apagado">{formatarDiaBR(c.ultimo.dataFato)}</span>}
                </div>
                <div className="truncate text-xs text-apagado">
                  {c.pessoas} {c.pessoas === 1 ? 'pessoa' : 'pessoas'} · {c.postos.length ? c.postos.join(', ') : 'sem posto vinculado'}
                  {c.situacao !== 'Ativo' && <span className="ml-1 rounded bg-amber-100 px-1.5 text-amber-900">{c.situacao}</span>}
                </div>
                <div className="mt-0.5 truncate text-sm text-apagado">
                  {c.ultimo ? (
                    <><span className="font-medium text-tinta">{ROTULO_TIPO_CLIENTE[c.ultimo.tipo]}:</span> {c.ultimo.texto}</>
                  ) : (
                    <span className="italic">Sem registros ainda</span>
                  )}
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function Secao({ titulo, vazio, testid, children, quantos }: { titulo: string; vazio: string; testid: string; quantos: number; children: React.ReactNode }) {
  return (
    <section className="cartao min-w-0" data-testid={testid}>
      <h2 className="mb-1 font-medium">{titulo} <span className="text-sm font-normal text-apagado">({quantos})</span></h2>
      {quantos === 0 ? <p className="text-sm text-apagado">{vazio}</p> : <ul className="divide-y divide-borda text-sm">{children}</ul>}
    </section>
  );
}

function Linha({ href, nome, detalhe }: { href: string; nome: string; detalhe?: string }) {
  return (
    <li className="flex items-baseline justify-between gap-2 py-1.5">
      <Link href={href} className="min-w-0 truncate hover:underline">{nome}</Link>
      {detalhe && <span className="shrink-0 text-xs text-apagado">{detalhe}</span>}
    </li>
  );
}

const prazo = (dias: number) => (dias < 0 ? `venceu há ${-dias} d` : dias === 0 ? 'hoje' : `em ${dias} d`);

async function Quadro({ perfil }: { perfil: Perfil }) {
  const dados = await dadosQuadroClientes();
  const q = montarQuadroClientes(dados.clientes, dados.colaboradores, hojeCivil());
  const comercial = podeVerComercial(perfil);
  const gestao = podeEditarCliente(perfil);
  const semCliente = gestao ? await postosSemCliente() : [];
  const numero = (rotulo: string, valor: number, testid: string) => (
    <div className="cartao" data-testid={testid}>
      <div className="text-xs text-apagado">{rotulo}</div>
      <div className="text-2xl font-semibold tabular-nums">{valor}</div>
    </div>
  );
  return (
    <div className="space-y-3 p-4">
      <p className="text-sm text-apagado">Use a busca acima para abrir a ficha de um cliente. A equipe de cada cliente vem do posto cadastrado em cada colaborador.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {numero('Clientes ativos', q.ativos, 'c-ativos')}
        {numero('Pessoas alocadas', q.pessoasAlocadas, 'c-alocadas')}
        {numero('Reclamações em 30 dias', dados.reclamacoes.length, 'c-reclamacoes')}
        {numero('Postos sem cliente', q.postosSemCliente.length, 'c-sem-cliente')}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Secao titulo="Reclamações dos últimos 30 dias" quantos={dados.reclamacoes.length} vazio="Nenhuma reclamação registrada." testid="reclamacoes">
          {dados.reclamacoes.map((r) => (
            <Linha key={r.id} href={`/clientes/${r.cliente.id}#r-${r.id}`} nome={`${r.cliente.nome}: ${r.texto}`} detalhe={formatarDiaBR(r.dataFato)} />
          ))}
        </Secao>
        <Secao titulo="Equipe abaixo do contratado" quantos={q.efetivoIncompleto.length} vazio="Todos os clientes com efetivo informado estão completos." testid="efetivo">
          {q.efetivoIncompleto.map((c) => <Linha key={c.id} href={`/clientes/${c.id}`} nome={c.nome} detalhe={`${c.alocados} de ${c.contratado}`} />)}
        </Secao>
        {comercial && (
          <>
            <Secao titulo="Contratos vencendo em 60 dias" quantos={q.contratosVencendo.length} vazio="Nenhum contrato vence nos próximos 60 dias." testid="vencendo">
              {q.contratosVencendo.map((c) => <Linha key={c.id} href={`/clientes/${c.id}`} nome={c.nome} detalhe={`${formatarDataCivil(c.data)} · ${prazo(c.dias)}`} />)}
            </Secao>
            <Secao titulo="Reajustes em 60 dias" quantos={q.reajustes.length} vazio="Nenhum reajuste previsto nos próximos 60 dias." testid="reajustes">
              {q.reajustes.map((c) => <Linha key={c.id} href={`/clientes/${c.id}`} nome={c.nome} detalhe={`${formatarDataCivil(c.data)} · ${prazo(c.dias)}`} />)}
            </Secao>
          </>
        )}
      </div>
      {gestao && (
        <Secao titulo="Postos sem cliente" quantos={semCliente.length} vazio="Todos os postos já pertencem a um cliente." testid="postos-sem-cliente">
          {semCliente.map((p) => {
            const qs = new URLSearchParams({ posto: p.nome, ...(p.razaoSugerida ? { razao: p.razaoSugerida } : {}) });
            return (
              <li key={p.nome} className="flex items-baseline justify-between gap-2 py-1.5">
                <span className="min-w-0 truncate">{p.nome} <span className="text-xs text-apagado">· {p.pessoas} {p.pessoas === 1 ? 'pessoa' : 'pessoas'}</span></span>
                <Link href={`/clientes/novo?${qs}`} className="shrink-0 text-xs font-medium text-marca">Criar cliente</Link>
              </li>
            );
          })}
        </Secao>
      )}
      {gestao && semCliente.length > 0 && (
        <p className="text-xs text-apagado">
          Dica: postos com nomes parecidos (ex.: “Base” e “Base (2W)”) podem ser do mesmo lugar. Ao criar ou editar um cliente, marque todos os nomes que valem para ele.
          Postos internos, como Base e Backup, não precisam virar cliente.
        </p>
      )}
    </div>
  );
}
