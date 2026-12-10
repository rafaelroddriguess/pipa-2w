'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { exigirPerfil } from '@/auth/guard';
import { atualizarCadastro } from '@/data/colaboradores';
import { ErroNegocio } from '@/domain/erros';
import { dataFatoDeInput } from '@/domain/datas';
import { hojeCivil } from '@/domain/quadro';

const CAMPOS = ['nome', 'funcao', 'posto', 'escala', 'situacao', 'matricula', 'cpf', 'telefone', 'endereco', 'dataNascimento', 'admissao', 'rg', 'ctps', 'pis', 'clienteRegistro'];

export async function salvarCadastro(form: FormData) {
  const u = await exigirPerfil('RH', 'GESTAO');
  const id = String(form.get('id'));
  const voltar = `/colaboradores/${id}/editar`;
  try {
    const agora = new Date();
    const dia = String(form.get('efeito') ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new ErroNegocio('DADOS_INVALIDOS', 'Informe a data da mudança.');
    // hoje: hora atual; outro dia: meio-dia daquele dia em Brasília
    const efeito = dia === hojeCivil(agora).toISOString().slice(0, 10) ? agora : dataFatoDeInput(`${dia}T12:00`);
    const entrada = { ...Object.fromEntries(CAMPOS.map((c) => [c, String(form.get(c) ?? '')])), salarioCentavos: String(form.get('salario') ?? '') };
    const r = await atualizarCadastro(u, id, entrada, { motivo: String(form.get('motivo') ?? ''), efeito, agora });
    revalidatePath(`/colaboradores/${id}`);
    revalidatePath('/colaboradores');
    redirect(`/colaboradores/${id}${r.mudou ? '?salvo=1' : ''}`);
  } catch (e) {
    if (e instanceof ErroNegocio) redirect(`${voltar}?erro=${encodeURIComponent(e.message)}`);
    throw e;
  }
}
