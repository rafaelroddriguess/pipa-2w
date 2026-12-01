import { TelaCentral } from '@/components/TelaCentral';
import { sair } from './acoes';

// Sair é sempre um POST: um link GET poderia ser pré-carregado pelo navegador e encerrar a sessão sem querer.
export default function Sair() {
  return (
    <TelaCentral titulo="Sair do PIPA">
      <form action={sair}><button className="botao w-full" type="submit">Sair</button></form>
    </TelaCentral>
  );
}
