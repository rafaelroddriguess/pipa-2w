import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ErroNegocio } from '@/domain/erros';

export const TAMANHO_MAX = 10 * 1024 * 1024;
export const TIPOS_ACEITOS = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf'];

export const pastaAnexos = () => path.resolve(process.env.ANEXOS_DIR ?? './dados/anexos');

export function validarArquivo(f: File) {
  if (!TIPOS_ACEITOS.includes(f.type)) {
    throw new ErroNegocio('ANEXO_INVALIDO', `O arquivo "${f.name}" não é foto nem PDF.`);
  }
  if (f.size > TAMANHO_MAX) {
    throw new ErroNegocio('ANEXO_INVALIDO', `O arquivo "${f.name}" passa de 10 MB.`);
  }
}

/** Grava o arquivo em disco e devolve o caminho relativo à pasta de anexos. */
export async function gravarArquivo(registroId: string, f: File): Promise<string> {
  const ext = path.extname(f.name).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 6);
  const relativo = path.join(registroId, `${randomUUID()}${ext}`);
  const destino = path.join(pastaAnexos(), relativo);
  await mkdir(path.dirname(destino), { recursive: true });
  await writeFile(destino, Buffer.from(await f.arrayBuffer()), { flag: 'wx' });
  return relativo;
}

export async function lerArquivo(relativo: string): Promise<Buffer> {
  const base = pastaAnexos();
  const alvo = path.resolve(base, relativo);
  if (!alvo.startsWith(base + path.sep)) throw new Error('Caminho de anexo inválido');
  return readFile(alvo);
}
