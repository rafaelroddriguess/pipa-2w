'use client';
import { useState } from 'react';
import { AssinaturaCanvas } from './AssinaturaCanvas';
import { ROTULO_PASSO, type Passo } from '@/domain/disciplina';

export type DadosDisciplina = {
  ocorrencias: number;
  advertencias: number;
  suspensoes: number;
  ultimo?: string;
  sugestao: Passo;
  modelo: string;
};

export function HistoricoDisciplinar({ d }: { d: DadosDisciplina }) {
  const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;
  return (
    <section aria-label="Histórico disciplinar" className="rounded-lg border border-aviso/30 bg-aviso/5 p-3 text-sm">
      <h2 className="mb-1 font-semibold text-aviso">Histórico disciplinar</h2>
      <p>
        {plural(d.ocorrencias, 'ocorrência', 'ocorrências')} · {plural(d.advertencias, 'advertência', 'advertências')} ·{' '}
        {plural(d.suspensoes, 'suspensão', 'suspensões')}
      </p>
      {d.ultimo && <p className="text-apagado">Último: {d.ultimo}</p>}
      <p className="mt-1">
        Sugestão: <strong>{ROTULO_PASSO[d.sugestao]}</strong>. <span className="text-apagado">A decisão é do RH.</span>
      </p>
      <p className="mt-1 text-xs text-apagado">
        Lembre: a punição deve ser aplicada logo após a falta, ser proporcional, e a mesma falta não pode ser punida duas vezes.
      </p>
    </section>
  );
}

export function CamposAssinatura() {
  const [assinatura, setAssinatura] = useState('');
  const [recusou, setRecusou] = useState(false);
  const [t1, setT1] = useState({ nome: '', assinatura: '' });
  const [t2, setT2] = useState({ nome: '', assinatura: '' });
  return (
    <section aria-label="Assinaturas" className="space-y-3 rounded-lg border border-borda p-3">
      <input type="hidden" name="assinatura" value={recusou ? '' : assinatura} />
      <input type="hidden" name="recusouAssinar" value={recusou ? 'sim' : 'nao'} />
      <input type="hidden" name="testemunhas" value={recusou ? JSON.stringify([t1, t2]) : ''} />
      {!recusou && <AssinaturaCanvas rotulo="Assinatura do colaborador" onChange={setAssinatura} />}
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={recusou} onChange={(e) => setRecusou(e.target.checked)} className="h-4 w-4" />
        O colaborador se recusou a assinar
      </label>
      {recusou && (
        <div className="space-y-4">
          <p className="text-sm text-apagado">Duas testemunhas devem presenciar a leitura e assinar.</p>
          {[{ v: t1, set: setT1, n: 1 }, { v: t2, set: setT2, n: 2 }].map(({ v, set, n }) => (
            <div key={n} className="space-y-2">
              <div>
                <label className="rotulo" htmlFor={`t${n}`}>Nome da testemunha {n}</label>
                <input id={`t${n}`} className="campo" value={v.nome} onChange={(e) => set({ ...v, nome: e.target.value })} />
              </div>
              <AssinaturaCanvas rotulo={`Assinatura da testemunha ${n}`} onChange={(png) => set((x) => ({ ...x, assinatura: png }))} />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
