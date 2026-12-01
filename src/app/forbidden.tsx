import Link from 'next/link';

export default function Proibido() {
  return (
    <main className="mx-auto max-w-md p-6 text-center">
      <h1 className="mb-2 text-xl font-semibold">Acesso não permitido</h1>
      <p className="mb-6 text-apagado">Seu perfil não tem acesso a esta página.</p>
      <Link href="/colaboradores" className="botao">Voltar aos colaboradores</Link>
    </main>
  );
}
