'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { TipoRegistro } from '@prisma/client';
import { salvarRegistro } from '@/app/(app)/colaboradores/[id]/novo/acoes';
import { CamposAssinatura, HistoricoDisciplinar, type DadosDisciplina } from './SecaoAdvertencia';
import { gravarArquivos, gravarTexto, lerArquivos, lerTexto, limparRascunho } from '@/lib/rascunho';

export type PropsForm = {
  colaboradorId: string;
  tipos: { valor: TipoRegistro; rotulo: string }[];
  tipoInicial: TipoRegistro;
  agora: string;
  corrige?: { id: string; texto: string; dataFato: string };
  disciplina: DadosDisciplina;
};

const COM_HISTORICO: TipoRegistro[] = ['OCORRENCIA', 'ADVERTENCIA', 'SUSPENSAO'];
const COM_ASSINATURA: TipoRegistro[] = ['ADVERTENCIA', 'SUSPENSAO'];

export function FormRegistro({ colaboradorId, tipos, tipoInicial, agora, corrige, disciplina }: PropsForm) {
  const router = useRouter();
  const idRascunho = `${colaboradorId}:${corrige?.id ?? 'novo'}`;
  const [tipo, setTipo] = useState<TipoRegistro>(tipoInicial);
  const [texto, setTexto] = useState(corrige?.texto ?? '');
  const [dataFato, setDataFato] = useState(corrige?.dataFato ?? agora);
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const carregado = useRef(false);

  useEffect(() => {
    const r = lerTexto(idRascunho);
    if (r) {
      if (r.tipo && tipos.some((t) => t.valor === r.tipo)) setTipo(r.tipo as TipoRegistro);
      if (r.texto) setTexto(r.texto);
      if (r.dataFato) setDataFato(r.dataFato);
      setAviso('Rascunho recuperado deste aparelho.');
    }
    lerArquivos(idRascunho).then((fs) => fs.length && setArquivos(fs));
    carregado.current = true;
  }, [idRascunho, tipos]);

  useEffect(() => {
    if (carregado.current) gravarTexto(idRascunho, { tipo, texto, dataFato });
  }, [idRascunho, tipo, texto, dataFato]);

  function escolherArquivos(e: React.ChangeEvent<HTMLInputElement>) {
    const novos = [...arquivos, ...Array.from(e.target.files ?? [])];
    setArquivos(novos);
    gravarArquivos(idRascunho, novos);
    e.target.value = '';
  }

  function removerArquivo(i: number) {
    const novos = arquivos.filter((_, j) => j !== i);
    setArquivos(novos);
    gravarArquivos(idRascunho, novos);
  }

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    const fd = new FormData(e.currentTarget);
    fd.delete('arquivos');
    arquivos.forEach((f) => fd.append('arquivos', f));
    setEnviando(true);
    try {
      const r = await salvarRegistro(fd);
      if (r.ok) {
        await limparRascunho(idRascunho);
        router.push(r.url);
        router.refresh();
        return;
      }
      setErro(r.erro);
    } catch {
      setErro('Não foi possível enviar. Verifique a conexão: o registro ficou guardado neste aparelho e você pode tentar de novo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4 p-4" noValidate>
      {aviso && <p className="rounded-lg bg-marca-clara px-3 py-2 text-sm text-marca-escura">{aviso}</p>}
      {corrige && (
        <p className="rounded-lg bg-aviso/10 px-3 py-2 text-sm text-aviso">
          Você está corrigindo um registro. O original continua no prontuário, marcado como corrigido.
        </p>
      )}
      <input type="hidden" name="colaboradorId" value={colaboradorId} />
      {corrige && <input type="hidden" name="corrigeId" value={corrige.id} />}
      <div>
        <label className="rotulo" htmlFor="tipo">Tipo de registro</label>
        <select id="tipo" name="tipo" className="campo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoRegistro)}>
          {tipos.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
        </select>
      </div>
      {COM_HISTORICO.includes(tipo) && <HistoricoDisciplinar d={disciplina} />}
      <div>
        <label className="rotulo" htmlFor="dataFato">Data e hora do fato</label>
        <input id="dataFato" name="dataFato" type="datetime-local" className="campo" value={dataFato} max={agora} onChange={(e) => setDataFato(e.target.value)} required />
      </div>
      <div>
        <div className="flex items-center justify-between">
          <label className="rotulo" htmlFor="texto">O que aconteceu</label>
          {COM_ASSINATURA.includes(tipo) && !texto && (
            <button type="button" className="mb-1 text-sm text-marca" onClick={() => setTexto(disciplina.modelo)}>Usar modelo de texto</button>
          )}
        </div>
        <textarea id="texto" name="texto" className="campo min-h-32" value={texto} onChange={(e) => setTexto(e.target.value)}
          placeholder="Descreva só fatos: o que, onde, quando e quem presenciou. Evite opiniões e apelidos." required />
      </div>
      <div>
        <span className="rotulo">Fotos e documentos</span>
        <label className="botao-sec w-full cursor-pointer">
          Adicionar foto ou PDF
          <input type="file" name="arquivos" className="sr-only" accept="image/*,application/pdf" multiple onChange={escolherArquivos} aria-label="Adicionar foto ou PDF" />
        </label>
        {arquivos.length > 0 && (
          <ul className="mt-2 space-y-1 text-sm">
            {arquivos.map((f, i) => (
              <li key={i} className="flex items-center justify-between rounded-lg bg-fundo px-3 py-1.5">
                <span className="truncate">{f.name}</span>
                <button type="button" className="text-alerta" onClick={() => removerArquivo(i)}>Remover</button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 text-xs text-apagado">Até 10 MB por arquivo.</p>
      </div>
      {COM_ASSINATURA.includes(tipo) && <CamposAssinatura />}
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="botao w-full" type="submit" disabled={enviando}>{enviando ? 'Enviando…' : 'Salvar no prontuário'}</button>
    </form>
  );
}
