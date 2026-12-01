import { exigirUsuario } from '@/auth/guard';
import { listarColaboradores } from '@/data/colaboradores';
import { ListaConversa } from '@/components/ListaConversa';
import { podeVerDadosPessoais } from '@/domain/permissoes';

export default async function Colaboradores({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await exigirUsuario();
  const { q } = await searchParams;
  const itens = await listarColaboradores(u.perfil, q);
  return (
    <main>
      <form className="border-b border-borda bg-white px-4 py-2" role="search">
        <input
          className="campo bg-fundo"
          type="search"
          name="q"
          defaultValue={q}
          aria-label="Buscar colaborador"
          placeholder={podeVerDadosPessoais(u.perfil) ? 'Buscar por nome, código, CPF ou posto' : 'Buscar por nome, código ou posto'}
        />
      </form>
      <p className="px-4 pt-2 text-xs text-apagado" data-testid="total">{itens.length} {itens.length === 1 ? 'colaborador' : 'colaboradores'}</p>
      <ListaConversa itens={itens} />
    </main>
  );
}
