import Link from 'next/link';
import { exigirUsuario } from '@/auth/guard';
import { podeAdministrar, ROTULO_PERFIL } from '@/domain/permissoes';
import { sair } from '@/app/sair/acoes';

export const dynamic = 'force-dynamic';

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const u = await exigirUsuario();
  const admin = podeAdministrar(u.perfil);
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col bg-white sm:border-x sm:border-borda">
      <header className="sticky top-0 z-10 bg-marca text-white">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/colaboradores" className="text-lg font-semibold">PIPA</Link>
          <div className="text-right text-xs leading-tight">
            <div className="font-medium">{u.nome}</div>
            <form action={sair} className="opacity-80">{ROTULO_PERFIL[u.perfil]} · <button type="submit" className="underline">Sair</button></form>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2 text-sm">
          <Link href="/colaboradores" className="rounded-full px-3 py-1 hover:bg-white/15">Colaboradores</Link>
          <Link href="/clientes" className="rounded-full px-3 py-1 hover:bg-white/15">Clientes</Link>
          {admin && (
            <>
              <Link href="/painel" className="rounded-full px-3 py-1 hover:bg-white/15">Painel</Link>
              <Link href="/admin/usuarios" className="rounded-full px-3 py-1 hover:bg-white/15">Usuários</Link>
              <Link href="/admin/importar" className="rounded-full px-3 py-1 hover:bg-white/15">Importar</Link>
            </>
          )}
        </nav>
      </header>
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}
