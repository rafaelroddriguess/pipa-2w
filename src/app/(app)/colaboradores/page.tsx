import Link from 'next/link';
import { exigirUsuario } from '@/auth/guard';
import { dadosDoQuadro, listarColaboradores } from '@/data/colaboradores';
import { ListaConversa } from '@/components/ListaConversa';
import { podeVerDadosPessoais } from '@/domain/permissoes';
import { formatarDataCivil } from '@/domain/datas';
import { montarQuadro } from '@/domain/quadro';

export default async function Colaboradores({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await exigirUsuario();
  const { q } = await searchParams;
  const busca = q?.trim();
  const pessoais = podeVerDadosPessoais(u.perfil);
  return (
    <main>
      <form className="border-b border-borda bg-white px-4 py-2" role="search">
        <input
          className="campo bg-fundo"
          type="search"
          name="q"
          defaultValue={q}
          aria-label="Buscar colaborador"
          placeholder={pessoais ? 'Nome, CPF, matrícula ou posto' : 'Nome, matrícula ou posto'}
        />
      </form>
      {busca ? <Resultado perfil={u.perfil} busca={busca} /> : <Quadro pessoais={pessoais} />}
    </main>
  );
}

async function Resultado({ perfil, busca }: { perfil: Parameters<typeof listarColaboradores>[0]; busca: string }) {
  const itens = await listarColaboradores(perfil, busca);
  return (
    <>
      <p className="px-4 pt-2 text-xs text-apagado" data-testid="total">{itens.length} {itens.length === 1 ? 'colaborador' : 'colaboradores'}</p>
      <ListaConversa itens={itens} />
    </>
  );
}

const diaMes = (d: Date) => formatarDataCivil(d).slice(0, 5);

function Pessoa({ id, nome, detalhe }: { id: string; nome: string; detalhe?: string }) {
  return (
    <li className="flex items-baseline justify-between gap-2 py-1.5">
      <Link href={`/colaboradores/${id}`} className="truncate hover:underline">{nome}</Link>
      {detalhe && <span className="shrink-0 text-xs text-apagado">{detalhe}</span>}
    </li>
  );
}

function Secao({ titulo, vazio, testid, children, quantos }: { titulo: string; vazio: string; testid: string; quantos: number; children: React.ReactNode }) {
  return (
    <section className="cartao" data-testid={testid}>
      <h2 className="mb-1 font-medium">{titulo} <span className="text-sm font-normal text-apagado">({quantos})</span></h2>
      {quantos === 0 ? <p className="text-sm text-apagado">{vazio}</p> : <ul className="divide-y divide-borda text-sm">{children}</ul>}
    </section>
  );
}

async function Quadro({ pessoais }: { pessoais: boolean }) {
  const q = montarQuadro(await dadosDoQuadro());
  const numero = (rotulo: string, valor: number, testid: string) => (
    <div className="cartao" data-testid={testid}>
      <div className="text-xs text-apagado">{rotulo}</div>
      <div className="text-2xl font-semibold tabular-nums">{valor}</div>
    </div>
  );
  return (
    <div className="space-y-3 p-4">
      <p className="text-sm text-apagado">Use a busca acima para abrir o prontuário de alguém.</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {numero('Colaboradores', q.total, 'q-total')}
        {numero('Em experiência', q.experiencia.length, 'q-experiencia')}
        {numero('Afastados', q.afastados.length, 'q-afastados')}
        {numero('Aviso prévio', q.avisoPrevio.length, 'q-aviso')}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Secao titulo="🎂 Aniversariantes de hoje" quantos={q.aniversariantesHoje.length} vazio="Ninguém faz aniversário hoje." testid="aniversariantes-hoje">
          {q.aniversariantesHoje.map((c) => <Pessoa key={c.id} id={c.id} nome={c.nome} detalhe={c.posto ?? undefined} />)}
        </Secao>
        <Secao titulo="Próximos 7 dias" quantos={q.aniversariantesSemana.length} vazio="Nenhum aniversário nos próximos 7 dias." testid="aniversariantes-semana">
          {q.aniversariantesSemana.map((c) => <Pessoa key={c.id} id={c.id} nome={c.nome} detalhe={diaMes(c.dia)} />)}
        </Secao>
        {pessoais && (
          <Secao titulo="Experiência: próximos vencimentos" quantos={q.experiencia.length} vazio="Ninguém em período de experiência." testid="experiencia">
            {q.experiencia.map((c) => (
              <Pessoa key={c.id} id={c.id} nome={c.nome}
                detalhe={`${c.diasParaVencer <= 7 ? '⚠ ' : ''}45 dias: ${diaMes(c.fim45)} · 90 dias: ${diaMes(c.fim90)}`} />
            ))}
          </Secao>
        )}
        <Secao titulo="Afastados" quantos={q.afastados.length} vazio="Ninguém afastado." testid="afastados">
          {q.afastados.map((c) => <Pessoa key={c.id} id={c.id} nome={c.nome} detalhe={c.posto ?? undefined} />)}
        </Secao>
        <Secao titulo="Aviso prévio" quantos={q.avisoPrevio.length} vazio="Ninguém em aviso prévio." testid="aviso">
          {q.avisoPrevio.map((c) => <Pessoa key={c.id} id={c.id} nome={c.nome} detalhe={c.posto ?? undefined} />)}
        </Secao>
      </div>
      {pessoais && (
        <p className="text-xs text-apagado">
          {q.admitidos30dias} admitidos nos últimos 30 dias · {q.semPosto} sem posto definido.
          Os prazos de 45 dias valem só para contrato de experiência 45 + 45; o limite legal é 90 dias.
        </p>
      )}
    </div>
  );
}
