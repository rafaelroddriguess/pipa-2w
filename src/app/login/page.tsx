import { TelaCentral } from '@/components/TelaCentral';
import { entrar } from './acoes';

const ERROS: Record<string, string> = {
  credenciais: 'E-mail ou senha incorretos.',
  bloqueado: 'Acesso bloqueado por 15 minutos após 5 tentativas erradas.',
};

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <TelaCentral titulo="PIPA – Grupo 2W" subtitulo="Prontuário individual dos colaboradores">
      <form action={entrar} className="space-y-4">
        {erro && ERROS[erro] && <p className="erro" role="alert">{ERROS[erro]}</p>}
        <div>
          <label className="rotulo" htmlFor="email">E-mail</label>
          <input className="campo" id="email" name="email" type="email" autoComplete="username" required />
        </div>
        <div>
          <label className="rotulo" htmlFor="senha">Senha</label>
          <input className="campo" id="senha" name="senha" type="password" autoComplete="current-password" required />
        </div>
        <button className="botao w-full" type="submit">Entrar</button>
      </form>
    </TelaCentral>
  );
}
