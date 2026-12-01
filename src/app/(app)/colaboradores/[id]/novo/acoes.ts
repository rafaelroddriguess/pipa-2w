'use server';
import { exigirUsuario } from '@/auth/guard';
import { criarRegistro } from '@/data/registros';
import { ErroNegocio } from '@/domain/erros';
import { dataFatoDeInput } from '@/domain/datas';
import type { TipoRegistro } from '@prisma/client';

export type Resultado = { ok: true; url: string } | { ok: false; erro: string };

export async function salvarRegistro(form: FormData): Promise<Resultado> {
  const u = await exigirUsuario();
  try {
    const colaboradorId = String(form.get('colaboradorId'));
    const testemunhas = form.get('testemunhas');
    const r = await criarRegistro(
      u,
      {
        colaboradorId,
        tipo: String(form.get('tipo')) as TipoRegistro,
        dataFato: dataFatoDeInput(String(form.get('dataFato') ?? '')),
        texto: String(form.get('texto') ?? ''),
        corrigeId: (form.get('corrigeId') as string) || undefined,
        assinatura: (form.get('assinatura') as string) || undefined,
        recusouAssinar: form.get('recusouAssinar') === 'sim',
        testemunhas: testemunhas ? JSON.parse(String(testemunhas)) : undefined,
      },
      form.getAll('arquivos').filter((f): f is File => f instanceof File),
    );
    return { ok: true, url: `/colaboradores/${colaboradorId}#r-${r.id}` };
  } catch (e) {
    if (e instanceof ErroNegocio) return { ok: false, erro: e.message };
    if (e instanceof Error && e.message === 'Data inválida') return { ok: false, erro: 'Informe a data e a hora do fato.' };
    throw e;
  }
}
