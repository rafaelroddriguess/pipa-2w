import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirPerfil } from '@/auth/guard';
import { buscarColaborador } from '@/data/colaboradores';
import { formatarCpf } from '@/domain/cpf';
import { SITUACOES } from '@/domain/cadastro';
import { hojeCivil } from '@/domain/quadro';
import { salvarCadastro } from './acoes';

const iso = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : '');

export default async function EditarCadastro({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  await exigirPerfil('RH', 'GESTAO');
  const { id } = await params;
  const { erro } = await searchParams;
  const c = await buscarColaborador(id);
  if (!c) notFound();
  const hoje = iso(hojeCivil());
  const campo = (rotulo: string, nome: string, valor: string, extra: Record<string, unknown> = {}) => (
    <div>
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} defaultValue={valor} className="campo" {...extra} />
    </div>
  );
  return (
    <main className="space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Link href={`/colaboradores/${id}`} aria-label="Voltar" className="text-xl text-apagado">‹</Link>
        <h1 className="text-lg font-semibold">Editar cadastro</h1>
      </div>
      <p className="text-sm text-apagado">{c.codigo} · {c.nome}</p>
      {erro && <p className="erro" role="alert">{erro}</p>}
      <form action={salvarCadastro} className="space-y-4">
        <input type="hidden" name="id" value={id} />
        <section className="cartao space-y-3">
          <h2 className="font-medium">Situação e alocação</h2>
          <div>
            <label className="rotulo" htmlFor="situacao">Situação</label>
            <select id="situacao" name="situacao" defaultValue={(SITUACOES as readonly string[]).includes(c.situacao) ? c.situacao : 'Ativo'} className="campo">
              {SITUACOES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          {campo('Função', 'funcao', c.funcao, { required: true })}
          {campo('Posto', 'posto', c.posto ?? '')}
          {campo('Escala', 'escala', c.escala ?? '')}
          <div className="grid grid-cols-2 gap-3">
            {campo('Data da mudança', 'efeito', hoje, { type: 'date', max: hoje, required: true })}
          </div>
          <div>
            <label className="rotulo" htmlFor="motivo">Motivo / observação</label>
            <textarea id="motivo" name="motivo" rows={3} className="campo" maxLength={1000}
              placeholder="Obrigatório ao mudar a situação. Ex.: pedido de demissão em 10/12; afastamento INSS." />
            <p className="mt-1 text-xs text-apagado">Mudanças de nome, função, posto, escala e situação ficam registradas no prontuário com este motivo. Não escreva diagnóstico ou dado de saúde aqui.</p>
          </div>
        </section>
        <section className="cartao space-y-3">
          <h2 className="font-medium">Dados do registro</h2>
          {campo('Nome completo', 'nome', c.nome, { required: true })}
          <div className="grid grid-cols-2 gap-3">
            {campo('Matrícula', 'matricula', c.matricula ?? '')}
            {campo('CPF', 'cpf', c.cpf ? formatarCpf(c.cpf) : '', { inputMode: 'numeric' })}
            {campo('Admissão', 'admissao', iso(c.admissao), { type: 'date' })}
            {campo('Nascimento', 'dataNascimento', iso(c.dataNascimento), { type: 'date' })}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {campo('Salário', 'salario', c.salarioCentavos != null ? (c.salarioCentavos / 100).toFixed(2).replace('.', ',') : '', { inputMode: 'decimal' })}
            {campo('RG', 'rg', c.rg ?? '')}
            {campo('CTPS', 'ctps', c.ctps ?? '')}
            {campo('PIS', 'pis', c.pis ?? '')}
          </div>
          {campo('Cliente no registro', 'clienteRegistro', c.clienteRegistro ?? '')}
          {campo('Telefone', 'telefone', c.telefone ?? '', { type: 'tel' })}
          {campo('Endereço', 'endereco', c.endereco ?? '')}
        </section>
        <button className="botao w-full">Salvar</button>
      </form>
    </main>
  );
}
