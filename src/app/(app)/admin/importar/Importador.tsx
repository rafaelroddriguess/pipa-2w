'use client';
import { useState } from 'react';
import Link from 'next/link';
import { analisar, importar, type Analise } from './acoes';

export function Importador() {
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [resultado, setResultado] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const fd = () => {
    const f = new FormData();
    f.append('planilha', arquivo!);
    return f;
  };

  async function verificar() {
    setOcupado(true);
    setResultado(null);
    try {
      setAnalise(await analisar(fd()));
    } finally {
      setOcupado(false);
    }
  }

  async function confirmar() {
    setOcupado(true);
    try {
      const r = await importar(fd());
      if (r.ok) {
        setResultado(`${r.criados} colaboradores importados (${r.de} a ${r.ate}).`);
        setAnalise(null);
        setArquivo(null);
      } else setAnalise({ ok: false, erro: r.erro });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="cartao space-y-2 text-sm">
        <p>Envie uma planilha <strong>.xlsx</strong> ou <strong>.csv</strong> com uma linha de cabeçalho.</p>
        <p className="text-apagado">Obrigatórias: <strong>nome e função</strong>. Opcionais: CPF (recomendado, evita duplicados), posto, escala, situação, telefone, endereço, data de nascimento (dd/mm/aaaa). Se a planilha tiver um título antes do cabeçalho, tudo bem.</p>
        <p className="text-apagado">CPFs repetidos ou já cadastrados são recusados e listados abaixo, sem duplicar ninguém.</p>
      </div>
      <label className="botao-sec w-full cursor-pointer">
        {arquivo ? arquivo.name : 'Escolher planilha'}
        <input type="file" className="sr-only" aria-label="Planilha" accept=".xlsx,.xls,.csv"
          onChange={(e) => { setArquivo(e.target.files?.[0] ?? null); setAnalise(null); setResultado(null); }} />
      </label>
      <button className="botao w-full" disabled={!arquivo || ocupado} onClick={verificar}>Verificar planilha</button>
      {resultado && <p className="rounded-lg bg-marca-clara px-3 py-2 text-marca-escura" role="status">{resultado} <Link className="underline" href="/colaboradores">Ver lista</Link></p>}
      {analise && !analise.ok && <p className="erro">{analise.erro}</p>}
      {analise?.ok && (
        <div className="space-y-3">
          <p className="font-medium" data-testid="resumo">{analise.validas.length} prontas para importar · {analise.erros.length} com problema</p>
          {analise.erros.length > 0 && (
            <ul className="space-y-1 rounded-lg border border-alerta/30 bg-alerta/5 p-3 text-sm" aria-label="Linhas com problema">
              {analise.erros.map((e) => <li key={e.linha}>Linha {e.linha}: {e.motivo}</li>)}
            </ul>
          )}
          {analise.validas.length > 0 && (
            <>
              <ul className="max-h-64 divide-y divide-borda overflow-auto rounded-lg border border-borda text-sm">
                {analise.validas.map((v, i) => <li key={i} className="px-3 py-1.5">{v.nome} · {v.funcao}{v.posto ? ` · ${v.posto}` : ''}</li>)}
              </ul>
              <button className="botao w-full" disabled={ocupado} onClick={confirmar}>Importar {analise.validas.length} colaboradores</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
