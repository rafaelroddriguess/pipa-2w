import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirUsuario } from '@/auth/guard';
import { db } from '@/data/db';
import { podeCorrigir } from '@/data/registros';
import { ROTULO_TIPO, tiposCriaveis } from '@/domain/permissoes';
import { formatarDataBR, paraInputLocal } from '@/domain/datas';
import { historicoDisciplinar, proximoPassoSugerido, textoModeloAdvertencia } from '@/domain/disciplina';
import { FormRegistro } from '@/components/FormRegistro';
import type { TipoRegistro } from '@prisma/client';

export default async function NovoRegistro({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ corrige?: string; tipo?: string }>;
}) {
  const { id } = await params;
  const { corrige: corrigeId, tipo: tipoParam } = await searchParams;
  const u = await exigirUsuario();
  const c = await db.colaborador.findUnique({
    where: { id },
    select: { id: true, nome: true, codigo: true, posto: true, registros: { select: { tipo: true, dataFato: true, corrigido: true } } },
  });
  if (!c) notFound();

  let corrige: { id: string; texto: string; dataFato: string; tipo: TipoRegistro } | undefined;
  if (corrigeId) {
    const o = await db.registro.findUnique({ where: { id: corrigeId }, include: { correcao: true } });
    if (!o || o.colaboradorId !== id || o.correcao || !podeCorrigir(u, o)) notFound();
    corrige = { id: o.id, texto: o.texto, dataFato: paraInputLocal(o.dataFato), tipo: o.tipo };
  }
  const h = historicoDisciplinar(c.registros);
  const disciplina = {
    ocorrencias: h.ocorrencias,
    advertencias: h.advertencias,
    suspensoes: h.suspensoes,
    ultimo: h.ultimo && `${ROTULO_TIPO[h.ultimo.tipo]} em ${formatarDataBR(h.ultimo.dataFato)}`,
    sugestao: proximoPassoSugerido(h),
    modelo: textoModeloAdvertencia({ nome: c.nome, codigo: c.codigo, posto: c.posto, data: formatarDataBR(new Date()) }),
  };
  const tipos = tiposCriaveis(u.perfil).map((t) => ({ valor: t, rotulo: ROTULO_TIPO[t] }));
  const tipoInicial = (corrige?.tipo ?? (tipos.some((t) => t.valor === tipoParam) ? tipoParam : 'OCORRENCIA')) as TipoRegistro;

  return (
    <main>
      <div className="flex items-center gap-3 border-b border-borda px-4 py-3">
        <Link href={`/colaboradores/${id}`} aria-label="Voltar" className="text-xl text-apagado">‹</Link>
        <div>
          <h1 className="font-semibold">{corrige ? 'Corrigir registro' : 'Novo registro'}</h1>
          <p className="text-sm text-apagado">{c.nome}</p>
        </div>
      </div>
      <FormRegistro colaboradorId={id} tipos={tipos} tipoInicial={tipoInicial} agora={paraInputLocal(new Date())}
        corrige={corrige && { id: corrige.id, texto: corrige.texto, dataFato: corrige.dataFato }} disciplina={disciplina} />
    </main>
  );
}
