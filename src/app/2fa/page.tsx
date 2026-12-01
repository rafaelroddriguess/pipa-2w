import { redirect } from 'next/navigation';
import QRCode from 'qrcode';
import { db } from '@/data/db';
import { lerSessao } from '@/auth/sessao';
import { novoSegredo, uriTotp } from '@/auth/totp';
import { TelaCentral } from '@/components/TelaCentral';
import { confirmarCodigo } from './acoes';

export default async function DoisFatores({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const s = await lerSessao();
  if (!s) redirect('/login');
  if (s.doisFatoresOk) redirect('/colaboradores');
  const { erro } = await searchParams;

  let segredo = s.usuario.totpSecret;
  if (!s.usuario.totpAtivo && !segredo) {
    segredo = novoSegredo();
    await db.usuario.update({ where: { id: s.usuarioId }, data: { totpSecret: segredo } });
  }
  const configurando = !s.usuario.totpAtivo;
  const qr = configurando && segredo ? await QRCode.toDataURL(uriTotp(s.usuario.email, segredo)) : null;

  return (
    <TelaCentral
      titulo="Verificação em duas etapas"
      subtitulo={configurando ? 'Primeiro acesso: configure o aplicativo autenticador' : 'Digite o código do seu aplicativo autenticador'}
    >
      <form action={confirmarCodigo} className="space-y-4">
        {erro && <p className="erro" role="alert">Código inválido. Tente de novo.</p>}
        {configurando && qr && (
          <div className="space-y-2 text-sm">
            <p>1. Instale o Google Authenticator ou o Microsoft Authenticator no celular.</p>
            <p>2. Leia este QR code no aplicativo:</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt="QR code para o aplicativo autenticador" className="mx-auto h-44 w-44" />
            <p className="text-apagado">
              Ou digite a chave: <code data-testid="segredo-totp" className="break-all font-mono">{segredo}</code>
            </p>
            <p>3. Digite abaixo o código de 6 dígitos que aparece no aplicativo.</p>
          </div>
        )}
        <div>
          <label className="rotulo" htmlFor="codigo">Código de 6 dígitos</label>
          <input className="campo tracking-widest" id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required />
        </div>
        <button className="botao w-full" type="submit">Confirmar</button>
      </form>
    </TelaCentral>
  );
}
