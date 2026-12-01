import Link from 'next/link';
import type { RegistroVisivel } from '@/data/registros';
import { ROTULO_TIPO, ROTULO_PERFIL } from '@/domain/permissoes';
import { formatarDataBR, formatarDiaBR } from '@/domain/datas';

const COR_TIPO: Record<string, string> = {
  OCORRENCIA: 'bg-aviso/10 text-aviso',
  ADVERTENCIA: 'bg-alerta/10 text-alerta',
  SUSPENSAO: 'bg-alerta/15 text-alerta',
  ELOGIO: 'bg-marca-clara text-marca-escura',
  TREINAMENTO: 'bg-[#e6ecf7] text-[#2c4a8a]',
};

export function LinhaDoTempo({ colaboradorId, registros }: { colaboradorId: string; registros: RegistroVisivel[] }) {
  if (!registros.length) {
    return <p className="p-6 text-center text-apagado">Nenhum registro ainda. Use “Novo registro” para começar o prontuário.</p>;
  }
  let diaAnterior = '';
  return (
    <ol className="space-y-3 px-3 py-4" aria-label="Linha do tempo">
      {registros.map((r) => {
        const dia = formatarDiaBR(r.dataFato);
        const separador = dia !== diaAnterior;
        diaAnterior = dia;
        return (
          <li key={r.id} id={`r-${r.id}`}>
            {separador && (
              <div className="mb-2 flex justify-center">
                <span className="rounded-full bg-white px-3 py-0.5 text-xs text-apagado shadow-sm">{dia}</span>
              </div>
            )}
            <article className={`rounded-xl border bg-white p-3 shadow-sm ${r.corrigido ? 'border-dashed border-borda opacity-70' : 'border-borda'}`}>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className={`rounded-md px-2 py-0.5 text-xs font-semibold ${COR_TIPO[r.tipo] ?? 'bg-fundo text-tinta'}`}>
                  {ROTULO_TIPO[r.tipo]}
                </span>
                {r.corrigeId && <span className="text-xs text-apagado">Correção</span>}
                {r.corrigido && <span className="text-xs font-medium text-aviso">Corrigido por registro posterior</span>}
              </div>
              {r.restrito ? (
                <p className="text-sm italic text-apagado">Registro restrito. Só o RH e a gestão veem o conteúdo.</p>
              ) : (
                <p className="whitespace-pre-wrap text-[15px] leading-snug">{r.texto}</p>
              )}
              {r.anexos.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {r.anexos.map((a) =>
                    a.mime.startsWith('image/') && !a.mime.includes('hei') ? (
                      <a key={a.id} href={`/api/anexos/${a.id}`} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={`/api/anexos/${a.id}`} alt={a.nome} className="h-24 w-24 rounded-lg border border-borda object-cover" />
                      </a>
                    ) : (
                      <a key={a.id} href={`/api/anexos/${a.id}`} target="_blank" rel="noreferrer" className="rounded-lg border border-borda px-2 py-1 text-sm text-marca underline">
                        {a.nome}
                      </a>
                    ),
                  )}
                </div>
              )}
              {(r.assinaturaColaborador || (r.testemunhas && r.testemunhas.length > 0)) && (
                <div className="mt-2 space-y-1 border-t border-borda pt-2 text-xs text-apagado">
                  {r.assinaturaColaborador && (
                    <div>
                      Assinatura do colaborador:
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={r.assinaturaColaborador} alt="Assinatura do colaborador" className="mt-1 h-14 rounded border border-borda bg-white" />
                    </div>
                  )}
                  {r.recusouAssinar && <div className="font-medium text-alerta">Colaborador recusou-se a assinar.</div>}
                  {r.testemunhas?.map((t, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span>Testemunha: {t.nome}</span>
                      {t.assinatura && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={t.assinatura} alt={`Assinatura de ${t.nome}`} className="h-8 rounded border border-borda bg-white" />
                      )}
                    </div>
                  ))}
                </div>
              )}
              <footer className="mt-2 flex items-center justify-between gap-2 text-xs text-apagado">
                <span>{r.autor.nome} · {ROTULO_PERFIL[r.autor.perfil]} · {formatarDataBR(r.dataFato)}</span>
                {r.podeCorrigir && (
                  <Link href={`/colaboradores/${colaboradorId}/novo?corrige=${r.id}`} className="font-medium text-marca">Corrigir</Link>
                )}
              </footer>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
