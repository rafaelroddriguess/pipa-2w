import Link from 'next/link';
import type { ItemLista } from '@/data/colaboradores';
import { ROTULO_TIPO } from '@/domain/permissoes';
import { formatarDiaBR } from '@/domain/datas';
import { Avatar } from './Avatar';

export function ListaConversa({ itens }: { itens: ItemLista[] }) {
  if (!itens.length) return <p className="p-6 text-center text-apagado">Nenhum colaborador encontrado.</p>;
  return (
    <ul className="divide-y divide-borda" aria-label="Colaboradores">
      {itens.map((c) => (
        <li key={c.id}>
          <Link href={`/colaboradores/${c.id}`} className="flex gap-3 px-4 py-3 hover:bg-fundo">
            <Avatar nome={c.nome} />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className="truncate font-medium">{c.nome}</span>
                {c.ultimoRegistro && (
                  <span className="shrink-0 text-xs text-apagado">{formatarDiaBR(c.ultimoRegistro.dataFato)}</span>
                )}
              </div>
              <div className="truncate text-xs text-apagado">
                {c.codigo} · {c.posto ?? 'Sem posto'}
                {c.situacao !== 'Ativo' && <span className="ml-1 rounded bg-amber-100 px-1.5 text-amber-900">{c.situacao}</span>}
              </div>
              <div className="mt-0.5 truncate text-sm text-apagado">
                {c.ultimoRegistro ? (
                  <><span className="font-medium text-tinta">{ROTULO_TIPO[c.ultimoRegistro.tipo]}:</span> {c.ultimoRegistro.resumo}</>
                ) : (
                  <span className="italic">Sem registros ainda</span>
                )}
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
