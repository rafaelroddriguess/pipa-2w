import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirUsuario } from '@/auth/guard';
import { prontuario } from '@/data/registros';
import { Avatar } from '@/components/Avatar';
import { LinhaDoTempo } from '@/components/LinhaDoTempo';
import { formatarCpf } from '@/domain/cpf';
import { formatarDataCivil } from '@/domain/datas';

export default async function Prontuario({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ salvo?: string }> }) {
  const { id } = await params;
  const { salvo } = await searchParams;
  const u = await exigirUsuario();
  const p = await prontuario(u, id);
  if (!p) notFound();
  const c = p.colaborador;
  return (
    <main className="flex flex-1 flex-col bg-fundo">
      <section className="border-b border-borda bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <Link href="/colaboradores" aria-label="Voltar" className="text-xl text-apagado">‹</Link>
          <Avatar nome={c.nome} grande />
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold">{c.nome}</h1>
            <p className="truncate text-sm text-apagado">{c.codigo} · {c.funcao} · {c.posto ?? 'Sem posto'}</p>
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
        {c.dadosPessoais && (
          <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-apagado">
            <div><dt className="inline">CPF: </dt><dd className="inline text-tinta">{c.cpf ? formatarCpf(c.cpf) : 'não informado'}</dd></div>
            {c.telefone && <div><dt className="inline">Telefone: </dt><dd className="inline text-tinta">{c.telefone}</dd></div>}
            {c.matricula && <div><dt className="inline">Matrícula: </dt><dd className="inline text-tinta">{c.matricula}</dd></div>}
            {c.admissao && <div><dt className="inline">Admissão: </dt><dd className="inline text-tinta">{formatarDataCivil(c.admissao)}</dd></div>}
            {c.dataNascimento && <div><dt className="inline">Nascimento: </dt><dd className="inline text-tinta">{formatarDataCivil(c.dataNascimento)}</dd></div>}
            {c.endereco && <div className="col-span-2"><dt className="inline">Endereço: </dt><dd className="inline text-tinta">{c.endereco}</dd></div>}
          </dl>
        )}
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
