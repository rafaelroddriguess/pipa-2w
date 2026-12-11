import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirPerfil } from '@/auth/guard';
import { db } from '@/data/db';
import { postosSemCliente } from '@/data/clientes';
import { FormCliente } from '@/components/FormCliente';

export default async function EditarCliente({ params }: { params: Promise<{ id: string }> }) {
  await exigirPerfil('GESTAO');
  const { id } = await params;
  const c = await db.cliente.findUnique({ where: { id }, include: { postos: { orderBy: { nome: 'asc' } } } });
  if (!c) notFound();
  const livres = await postosSemCliente();
  return (
    <main className="space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Link href={`/clientes/${id}`} aria-label="Voltar" className="text-xl text-apagado">‹</Link>
        <h1 className="text-lg font-semibold">Editar cliente</h1>
      </div>
      <p className="text-sm text-apagado">{c.nome}</p>
      <FormCliente id={id} livres={livres} v={{ ...c, postos: c.postos.map((p) => p.nome) }} />
    </main>
  );
}
