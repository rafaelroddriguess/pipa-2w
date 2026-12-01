'use client';
// Rascunho local do formulário: texto em localStorage, fotos em IndexedDB.
// Tudo protegido por try/catch: se o navegador bloquear o armazenamento, o formulário segue funcionando.

export type RascunhoTexto = { tipo?: string; texto?: string; dataFato?: string };

const chave = (id: string) => `pipa-rascunho:${id}`;

export function lerTexto(id: string): RascunhoTexto | null {
  try {
    const v = localStorage.getItem(chave(id));
    return v ? JSON.parse(v) : null;
  } catch {
    return null;
  }
}

export function gravarTexto(id: string, r: RascunhoTexto) {
  try {
    localStorage.setItem(chave(id), JSON.stringify(r));
  } catch {}
}

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, falha) => {
    const req = indexedDB.open('pipa-rascunhos', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('arquivos');
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
}

export async function gravarArquivos(id: string, arquivos: File[]) {
  try {
    const bd = await abrir();
    const tx = bd.transaction('arquivos', 'readwrite');
    tx.objectStore('arquivos').put(arquivos, chave(id));
    await new Promise((ok) => (tx.oncomplete = ok));
  } catch {}
}

export async function lerArquivos(id: string): Promise<File[]> {
  try {
    const bd = await abrir();
    const req = bd.transaction('arquivos').objectStore('arquivos').get(chave(id));
    return await new Promise((ok) => {
      req.onsuccess = () => ok((req.result as File[]) ?? []);
      req.onerror = () => ok([]);
    });
  } catch {
    return [];
  }
}

export async function limparRascunho(id: string) {
  try {
    localStorage.removeItem(chave(id));
    const bd = await abrir();
    bd.transaction('arquivos', 'readwrite').objectStore('arquivos').delete(chave(id));
  } catch {}
}
