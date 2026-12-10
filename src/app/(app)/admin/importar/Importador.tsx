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
        const partes = [];
        if (r.criados) partes.push(`${r.criados} colaboradores importados (${r.de} a ${r.ate})`);
        if (r.atualizados) partes.push(`${r.atualizados} cadastros atualizados`);
        setResultado(partes.join(' · ') + '.');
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
        <p className="text-apagado">Obrigatórias: <strong>nome e função</strong>. Opcionais: CPF (recomendado, evita duplicados), matrícula, posto, escala, situação, telefone, endereço, data de nascimento e de admissão (dd/mm/aaaa). Se a planilha tiver um título antes do cabeçalho, tudo bem. Outras colunas (salário, RG, CTPS, PIS) são ignoradas.</p>
        <p className="text-apagado">Quem já está cadastrado (mesmo CPF, mesma matrícula, ou mesmo nome em cadastro ainda sem CPF) é <strong>atualizado</strong>, sem duplicar. Para corrigir um nome abreviado, use a coluna <strong>nome no sistema</strong> com o nome como está hoje.</p>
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
          <p className="font-medium" data-testid="resumo">
            {analise.validas.length} prontas para importar · {analise.atualizacoes.length} atualizações · {analise.erros.length} com problema
            {analise.semAlteracao > 0 && ` · ${analise.semAlteracao} sem alteração`}
          </p>
          {analise.erros.length > 0 && (
            <ul className="space-y-1 rounded-lg border border-alerta/30 bg-alerta/5 p-3 text-sm" aria-label="Linhas com problema">
              {analise.erros.map((e) => <li key={e.linha}>Linha {e.linha}: {e.motivo}</li>)}
            </ul>
          )}
          {analise.validas.length > 0 && (
            <ul className="max-h-64 divide-y divide-borda overflow-auto rounded-lg border border-borda text-sm" aria-label="Novos">
              {analise.validas.map((v, i) => <li key={i} className="px-3 py-1.5">{v.nome} · {v.funcao}{v.posto ? ` · ${v.posto}` : ''}</li>)}
            </ul>
          )}
          {analise.atualizacoes.length > 0 && (
            <ul className="max-h-64 divide-y divide-borda overflow-auto rounded-lg border border-borda text-sm" aria-label="Atualizações">
              {analise.atualizacoes.map((a, i) => (
                <li key={i} className="px-3 py-1.5">
                  {a.nomeAtual}{a.nome && a.nome !== a.nomeAtual ? ` → ${a.nome}` : ''}
                  <span className="text-apagado"> · muda {a.campos.join(', ')}</span>
                </li>
              ))}
            </ul>
          )}
          {(analise.validas.length > 0 || analise.atualizacoes.length > 0) && (
            <button className="botao w-full" disabled={ocupado} onClick={confirmar}>
              {[
                analise.validas.length && `Importar ${analise.validas.length} colaboradores`,
                analise.atualizacoes.length && `atualizar ${analise.atualizacoes.length}`,
              ].filter(Boolean).join(' e ').replace(/^a/, 'A')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
