import Link from 'next/link';
import { exigirPerfil } from '@/auth/guard';
import { postosSemCliente } from '@/data/clientes';
import { FormCliente } from '@/components/FormCliente';

export default async function NovoCliente({ searchParams }: { searchParams: Promise<{ posto?: string; razao?: string }> }) {
  await exigirPerfil('GESTAO');
  const { posto, razao } = await searchParams;
  const livres = await postosSemCliente();
  return (
    <main className="space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Link href="/clientes" aria-label="Voltar" className="text-xl text-apagado">‹</Link>
        <h1 className="text-lg font-semibold">Novo cliente</h1>
      </div>
      {razao && <p className="text-sm text-apagado">Razão social sugerida a partir do “cliente no registro” de quem trabalha no posto. Confira antes de salvar.</p>}
      <FormCliente
        livres={livres}
        marcados={posto ? [posto] : []}
        v={{
          nome: posto ?? '', razaoSocial: razao ?? null, cnpj: null, endereco: null, contatoNome: null, contatoTelefone: null,
          contatoEmail: null, situacao: 'Ativo', efetivoContratado: null, inicioContrato: null, fimContrato: null,
          proximoReajuste: null, valorMensalCentavos: null, postos: [],
        }}
      />
    </main>
  );
}
