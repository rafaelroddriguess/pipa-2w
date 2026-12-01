'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { exigirPerfil } from '@/auth/guard';
import { criarUsuario, definirAtivo, zerarDoisFatores } from '@/data/usuarios';
import { ErroNegocio } from '@/domain/erros';
import type { Perfil } from '@prisma/client';

export async function acaoCriar(form: FormData) {
  const admin = await exigirPerfil('RH', 'GESTAO');
  try {
    await criarUsuario(admin.id, {
      nome: String(form.get('nome') ?? ''),
      email: String(form.get('email') ?? ''),
      perfil: String(form.get('perfil')) as Perfil,
      senha: String(form.get('senha') ?? ''),
    });
  } catch (e) {
    if (e instanceof ErroNegocio) redirect(`/admin/usuarios?erro=${encodeURIComponent(e.message)}`);
    throw e;
  }
  revalidatePath('/admin/usuarios');
  redirect('/admin/usuarios?ok=criado');
}

export async function acaoAtivo(form: FormData) {
  const admin = await exigirPerfil('RH', 'GESTAO');
  try {
    await definirAtivo(admin.id, String(form.get('id')), form.get('ativo') === 'sim');
  } catch (e) {
    if (e instanceof ErroNegocio) redirect(`/admin/usuarios?erro=${encodeURIComponent(e.message)}`);
    throw e;
  }
  revalidatePath('/admin/usuarios');
}

export async function acaoZerar2fa(form: FormData) {
  const admin = await exigirPerfil('RH', 'GESTAO');
  await zerarDoisFatores(admin.id, String(form.get('id')));
  revalidatePath('/admin/usuarios');
}
