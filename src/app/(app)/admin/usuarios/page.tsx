import { exigirPerfil } from '@/auth/guard';
import { db } from '@/data/db';
import { ROTULO_PERFIL } from '@/domain/permissoes';
import { acaoAtivo, acaoCriar, acaoZerar2fa } from './acoes';

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const eu = await exigirPerfil('RH', 'GESTAO');
  const { erro, ok } = await searchParams;
  const usuarios = await db.usuario.findMany({ orderBy: [{ ativo: 'desc' }, { nome: 'asc' }] });
  return (
    <main className="space-y-4 p-4">
      <h1 className="text-lg font-semibold">Usuários</h1>
      <ul className="divide-y divide-borda rounded-xl border border-borda bg-white" aria-label="Usuários">
        {usuarios.map((u) => (
          <li key={u.id} className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 ${u.ativo ? '' : 'opacity-60'}`}>
            <div className="min-w-0">
              <div className="font-medium">{u.nome} {!u.ativo && <span className="text-xs text-alerta">(desativado)</span>}</div>
              <div className="truncate text-xs text-apagado">{u.email} · {ROTULO_PERFIL[u.perfil]} · {u.totpAtivo ? '2 etapas ativa' : '2 etapas pendente'}</div>
            </div>
            {u.id !== eu.id && (
              <div className="flex gap-2 text-sm">
                <form action={acaoZerar2fa}><input type="hidden" name="id" value={u.id} /><button className="text-marca" aria-label={`Zerar 2 etapas de ${u.nome}`}>Zerar 2 etapas</button></form>
                <form action={acaoAtivo}>
                  <input type="hidden" name="id" value={u.id} />
                  <input type="hidden" name="ativo" value={u.ativo ? 'nao' : 'sim'} />
                  <button className={u.ativo ? 'text-alerta' : 'text-marca'} aria-label={`${u.ativo ? 'Desativar' : 'Reativar'} ${u.nome}`}>{u.ativo ? 'Desativar' : 'Reativar'}</button>
                </form>
              </div>
            )}
          </li>
        ))}
      </ul>
      <form action={acaoCriar} className="cartao space-y-3">
        <h2 className="font-medium">Novo usuário</h2>
        {erro && <p className="erro">{erro}</p>}
        {ok && <p className="rounded-lg bg-marca-clara px-3 py-2 text-sm text-marca-escura">Usuário criado. Entregue a senha inicial pessoalmente; no primeiro acesso ele configura as 2 etapas.</p>}
        <div><label className="rotulo" htmlFor="nome">Nome</label><input id="nome" name="nome" className="campo" required /></div>
        <div><label className="rotulo" htmlFor="email">E-mail</label><input id="email" name="email" type="email" className="campo" required /></div>
        <div>
          <label className="rotulo" htmlFor="perfil">Perfil</label>
          <select id="perfil" name="perfil" className="campo" defaultValue="FISCAL">
            <option value="FISCAL">Fiscal</option><option value="RH">RH</option><option value="GESTAO">Gestão</option>
          </select>
        </div>
        <div><label className="rotulo" htmlFor="senha">Senha inicial</label><input id="senha" name="senha" type="text" className="campo" autoComplete="off" required /><p className="mt-1 text-xs text-apagado">10 caracteres ou mais, com letras e números.</p></div>
        <button className="botao w-full">Criar usuário</button>
      </form>
    </main>
  );
}
