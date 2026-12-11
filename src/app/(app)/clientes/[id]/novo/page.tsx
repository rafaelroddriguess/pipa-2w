import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirUsuario } from '@/auth/guard';
import { db } from '@/data/db';
import { podeCorrigirCliente } from '@/data/clientes';
import { ROTULO_TIPO_CLIENTE, tiposClienteCriaveis } from '@/domain/clientes';
import { paraInputLocal } from '@/domain/datas';
import { FormRegistroCliente } from '@/components/FormRegistroCliente';

export default async function NovoRegistroCliente({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ corrige?: string; tipo?: string }>;
}) {
  const { id } = await params;
  const { corrige: corrigeId, tipo: tipoParam } = await searchParams;
  const u = await exigirUsuario();
  const c = await db.cliente.findUnique({ where: { id }, select: { id: true, nome: true } });
  if (!c) notFound();

  let corrige: { id: string; texto: string; dataFato: string; tipo: string } | undefined;
  if (corrigeId) {
    const o = await db.registroCliente.findUnique({ where: { id: corrigeId }, include: { correcao: true } });
    if (!o || o.clienteId !== id || o.correcao || !podeCorrigirCliente(u, o)) notFound();
    corrige = { id: o.id, texto: o.texto, dataFato: paraInputLocal(o.dataFato), tipo: o.tipo };
  }
  const tipos = tiposClienteCriaveis(u.perfil).map((t) => ({ valor: t, rotulo: ROTULO_TIPO_CLIENTE[t] }));
  const tipoInicial = corrige?.tipo ?? (tipos.some((t) => t.valor === tipoParam) ? tipoParam! : 'RECLAMACAO');

  return (
    <main>
      <div className="flex items-center gap-3 border-b border-borda px-4 py-3">
        <Link href={`/clientes/${id}`} aria-label="Voltar" className="text-xl text-apagado">‹</Link>
        <div>
          <h1 className="font-semibold">{corrige ? 'Corrigir registro' : 'Novo registro'}</h1>
          <p className="text-sm text-apagado">{c.nome}</p>
        </div>
      </div>
      <FormRegistroCliente clienteId={id} tipos={tipos} tipoInicial={tipoInicial} agora={paraInputLocal(new Date())}
        corrige={corrige && { id: corrige.id, texto: corrige.texto, dataFato: corrige.dataFato }} />
    </main>
  );
}
