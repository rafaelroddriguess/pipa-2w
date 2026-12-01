import { redirect } from 'next/navigation';
import { lerSessao } from '@/auth/sessao';
import { TelaCentral } from '@/components/TelaCentral';
import { aceitarTermo } from './acoes';

export default async function Termo({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const s = await lerSessao();
  if (!s) redirect('/login');
  if (!s.doisFatoresOk) redirect('/2fa');
  if (s.usuario.termoAceitoEm) redirect('/colaboradores');
  const { erro } = await searchParams;
  return (
    <TelaCentral titulo="Termo de ciência" subtitulo="PIPA 2027 – Gestão Individual de Colaboradores">
      <form action={aceitarTermo} className="space-y-4 text-sm leading-relaxed">
        {erro && <p className="erro" role="alert">Para continuar, marque que você leu e concorda.</p>}
        <p>
          Declaro que recebi orientação sobre o PIPA 2027 – Gestão Individual de Colaboradores, compreendi as regras de
          cadastro, atualização, confidencialidade e acesso restrito, e comprometo-me a utilizar as informações
          exclusivamente para as atividades profissionais autorizadas.
        </p>
        <ul className="list-disc space-y-1 pl-5 text-apagado">
          <li>É proibido mostrar, encaminhar, fotografar, capturar tela, copiar ou divulgar o conteúdo a pessoas não autorizadas.</li>
          <li>Registros não são apagados. Quando houver erro, faça uma correção identificada.</li>
          <li>Comunique imediatamente perda de aparelho, acesso suspeito ou divulgação indevida.</li>
        </ul>
        <p className="text-apagado">Usuário: <strong className="text-tinta">{s.usuario.nome}</strong></p>
        <label className="flex items-start gap-2">
          <input type="checkbox" name="aceite" value="sim" className="mt-1 h-4 w-4" />
          <span>Li e concordo com o termo de ciência.</span>
        </label>
        <button className="botao w-full" type="submit">Aceitar e continuar</button>
      </form>
    </TelaCentral>
  );
}
