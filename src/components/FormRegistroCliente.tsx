'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { salvarRegistroCliente } from '@/app/(app)/clientes/acoes';

const DICAS: Record<string, string> = {
  RECLAMACAO: 'Quem reclamou (nome e cargo), por qual canal, o que foi relatado e qual colaborador ou posto envolve. A resposta dada entra num registro seguinte.',
  VISITA: 'Quem visitou, com quem conversou e o que foi combinado.',
  ORCAMENTO: 'Serviço, quantidade de postos e escalas, valor proposto e validade. Anexe o PDF da proposta.',
  CONTRATO: 'Número, vigência, efetivo e valor. Anexe o contrato ou o aditivo assinado.',
  REAJUSTE: 'Índice, percentual, valor anterior e novo e a partir de quando vale.',
  ENCERRAMENTO: 'Motivo, data do último dia de serviço e o que acontece com a equipe.',
};

export function FormRegistroCliente({ clienteId, tipos, tipoInicial, agora, corrige }: {
  clienteId: string;
  tipos: { valor: string; rotulo: string }[];
  tipoInicial: string;
  agora: string;
  corrige?: { id: string; texto: string; dataFato: string };
}) {
  const router = useRouter();
  const [tipo, setTipo] = useState(tipoInicial);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  // antes de o JavaScript carregar, o botão enviaria o formulário pela URL e o texto se perderia
  const [pronto, setPronto] = useState(false);
  useEffect(() => setPronto(true), []);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const r = await salvarRegistroCliente(new FormData(e.currentTarget));
      if (r.ok) {
        router.push(r.url);
        router.refresh();
        return;
      }
      setErro(r.erro);
    } catch {
      setErro('Não foi possível enviar. Verifique a conexão e tente de novo.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-4 p-4" noValidate>
      {corrige && (
        <p className="rounded-lg bg-aviso/10 px-3 py-2 text-sm text-aviso">
          Você está corrigindo um registro. O original continua na ficha, marcado como corrigido.
        </p>
      )}
      <input type="hidden" name="clienteId" value={clienteId} />
      {corrige && <input type="hidden" name="corrigeId" value={corrige.id} />}
      <div>
        <label className="rotulo" htmlFor="tipo">Tipo de registro</label>
        <select id="tipo" name="tipo" className="campo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          {tipos.map((t) => <option key={t.valor} value={t.valor}>{t.rotulo}</option>)}
        </select>
      </div>
      <div>
        <label className="rotulo" htmlFor="dataFato">Data e hora do fato</label>
        <input id="dataFato" name="dataFato" type="datetime-local" className="campo" defaultValue={corrige?.dataFato ?? agora} max={agora} required />
      </div>
      <div>
        <label className="rotulo" htmlFor="texto">O que aconteceu</label>
        <textarea id="texto" name="texto" className="campo min-h-32" defaultValue={corrige?.texto} required
          placeholder={DICAS[tipo] ?? 'Descreva só fatos: o que, quando e quem participou.'} />
      </div>
      <div>
        <label className="rotulo" htmlFor="arquivos">Fotos e documentos</label>
        <input id="arquivos" type="file" name="arquivos" className="campo" accept="image/*,application/pdf" multiple />
        <p className="mt-1 text-xs text-apagado">Até 10 MB por arquivo.</p>
      </div>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <button className="botao w-full" type="submit" disabled={!pronto || enviando}>{enviando ? 'Enviando…' : 'Salvar na ficha do cliente'}</button>
    </form>
  );
}
