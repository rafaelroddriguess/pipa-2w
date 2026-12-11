'use server';
import { revalidatePath } from 'next/cache';
import { exigirPerfil, exigirUsuario } from '@/auth/guard';
import { criarRegistroCliente, salvarCliente } from '@/data/clientes';
import { ErroNegocio } from '@/domain/erros';
import { dataFatoDeInput } from '@/domain/datas';
import type { TipoRegistroCliente } from '@prisma/client';

const CAMPOS = [
  'nome', 'razaoSocial', 'cnpj', 'endereco', 'contatoNome', 'contatoTelefone', 'contatoEmail', 'situacao',
  'efetivoContratado', 'inicioContrato', 'fimContrato', 'proximoReajuste',
];

export type Resultado = { ok: true; url: string } | { ok: false; erro: string };

export async function salvarCadastroCliente(form: FormData): Promise<Resultado> {
  const u = await exigirPerfil('GESTAO');
  const id = (form.get('id') as string) || null;
  try {
    const extras = String(form.get('postoExtra') ?? '').split(',').map((p) => p.trim()).filter(Boolean);
    const postos = [...form.getAll('postos').map(String), ...extras];
    const entrada = {
      ...Object.fromEntries(CAMPOS.map((c) => [c, String(form.get(c) ?? '')])),
      valorMensalCentavos: String(form.get('valorMensal') ?? ''),
      postos,
    };
    const c = await salvarCliente(u, id, entrada);
    revalidatePath('/clientes');
    revalidatePath(`/clientes/${c.id}`);
    return { ok: true, url: `/clientes/${c.id}?salvo=1` };
  } catch (e) {
    if (e instanceof ErroNegocio) return { ok: false, erro: e.message };
    throw e;
  }
}

export async function salvarRegistroCliente(form: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  const clienteId = String(form.get('clienteId'));
  try {
    let dataFato: Date;
    try {
      dataFato = dataFatoDeInput(String(form.get('dataFato') ?? ''));
    } catch {
      throw new ErroNegocio('DADOS_INVALIDOS', 'Informe a data e a hora do fato.');
    }
    const r = await criarRegistroCliente(
      u,
      {
        clienteId,
        tipo: String(form.get('tipo')) as TipoRegistroCliente,
        dataFato,
        texto: String(form.get('texto') ?? ''),
        corrigeId: (form.get('corrigeId') as string) || undefined,
      },
      form.getAll('arquivos').filter((f): f is File => f instanceof File),
    );
    revalidatePath(`/clientes/${clienteId}`);
    revalidatePath('/clientes');
    return { ok: true, url: `/clientes/${clienteId}#r-${r.id}` };
  } catch (e) {
    if (e instanceof ErroNegocio) return { ok: false, erro: e.message };
    throw e;
  }
}
