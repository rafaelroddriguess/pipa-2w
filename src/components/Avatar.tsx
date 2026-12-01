import { iniciais } from '@/domain/texto';

const CORES = ['bg-[#0f6e5c]', 'bg-[#3d5a98]', 'bg-[#8a4b9c]', 'bg-[#a8582b]', 'bg-[#2f7d8c]', 'bg-[#6b6f2a]'];

export function Avatar({ nome, grande }: { nome: string; grande?: boolean }) {
  const cor = CORES[[...nome].reduce((s, c) => s + c.charCodeAt(0), 0) % CORES.length];
  return (
    <div className={`${cor} ${grande ? 'h-12 w-12 text-base' : 'h-11 w-11 text-sm'} flex shrink-0 items-center justify-center rounded-full font-semibold text-white`}>
      {iniciais(nome)}
    </div>
  );
}
