import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirUsuario } from '@/auth/guard';
import { prontuario } from '@/data/registros';
import { clienteDoPosto } from '@/data/clientes';
import { Avatar } from '@/components/Avatar';
import { LinhaDoTempo } from '@/components/LinhaDoTempo';
import { formatarCpf } from '@/domain/cpf';
import { formatarDataCivil } from '@/domain/datas';
import { anosCompletos, formatarSalario, tempoDeCasa } from '@/domain/cadastro';
import { hojeCivil } from '@/domain/quadro';

export default async function Prontuario({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const { id } = await params;
  const { salvo } = await searchParams;
  const u = await exigirUsuario();
  const p = await prontuario(u, id);
  if (!p) notFound();
  const c = p.colaborador;
  const cliente = await clienteDoPosto(c.posto);
  return (
    <main className="flex flex-1 flex-col bg-fundo">
      <section className="border-b border-borda bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/colaboradores" aria-label="Voltar" className="text-xl text-apagado">‹</Link>
          <Avatar nome={c.nome} grande />
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold">{c.nome}</h1>
            <p className="truncate text-sm text-apagado">
              {c.codigo} · {c.funcao} · {c.posto ?? 'Sem posto'}
              {cliente && <> · <Link href={`/clientes/${cliente.id}`} className="text-marca" data-testid="link-cliente">{cliente.nome}</Link></>}
            </p>
            {(c.escala || c.situacao !== 'Ativo') && (
              <p className="truncate text-xs text-apagado">
                {c.escala}
                {c.situacao !== 'Ativo' && <span data-testid="situacao" className="ml-1 rounded bg-amber-100 px-1.5 text-amber-900">{c.situacao}</span>}
              </p>
            )}
          </div>
        </div>
        {c.dadosPessoais && (
          <div className="mt-2 flex items-center justify-between gap-2">
            {salvo ? <p className="text-sm text-marca-escura" role="status">Cadastro atualizado.</p> : <span />}
            <Link href={`/colaboradores/${c.id}/editar`} className="text-sm font-medium text-marca">Editar cadastro</Link>
          </div>
        )}
        {c.dadosPessoais && <Ficha c={c} />}
      </section>
      <div className="flex-1">
        <LinhaDoTempo colaboradorId={c.id} registros={p.registros} />
      </div>
      <div className="sticky bottom-0 border-t border-borda bg-white p-3">
        <Link href={`/colaboradores/${c.id}/novo`} className="botao w-full">Novo registro</Link>
      </div>
    </main>
  );
}

type Colab = NonNullable<Awaited<ReturnType<typeof prontuario>>>['colaborador'];

/** Tudo o que o RH tem do colaborador. Só RH e gestão chegam aqui (o fiscal recebe esses campos vazios). */
function Ficha({ c }: { c: Colab }) {
  const hoje = hojeCivil();
  const vazio = <span className="text-apagado">não informado</span>;
  const item = (rotulo: string, valor: React.ReactNode, largo = false) => (
    <div className={largo ? 'col-span-2' : ''}>
      <dt className="text-apagado">{rotulo}</dt>
      <dd className="text-tinta">{valor ?? vazio}</dd>
    </div>
  );
  const grupo = (titulo: string, filhos: React.ReactNode) => (
    <section>
      <h2 className="mb-1 text-xs font-semibold uppercase tracking-wide text-apagado">{titulo}</h2>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">{filhos}</dl>
    </section>
  );
  return (
    <div className="mt-3 grid gap-4 sm:grid-cols-3" data-testid="ficha">
      {grupo('Contrato', <>
        {item('Matrícula', c.matricula)}
        {item('Situação', c.situacao)}
        {item('Admissão', c.admissao && `${formatarDataCivil(c.admissao)} (${tempoDeCasa(c.admissao, hoje)})`, true)}
        {item('Salário', c.salarioCentavos != null ? formatarSalario(c.salarioCentavos) : null)}
        {item('Escala', c.escala)}
        {item('Cliente no registro', c.clienteRegistro, true)}
      </>)}
      {grupo('Documentos', <>
        {item('CPF', c.cpf && formatarCpf(c.cpf))}
        {item('RG', c.rg)}
        {item('CTPS', c.ctps)}
        {item('PIS', c.pis)}
      </>)}
      {grupo('Pessoal e contato', <>
        {item('Nascimento', c.dataNascimento && `${formatarDataCivil(c.dataNascimento)} (${anosCompletos(c.dataNascimento, hoje)} anos)`, true)}
        {item('Telefone', c.telefone)}
        {item('Endereço', c.endereco, true)}
      </>)}
    </div>
  );
}
