'use client';
import { useEffect, useRef } from 'react';

/** Quadro para assinar com o dedo ou o mouse. Chama onChange com PNG em base64, ou '' quando limpo. */
export function AssinaturaCanvas({ rotulo, onChange }: { rotulo: string; onChange: (png: string) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const tracou = useRef(false);

  useEffect(() => {
    const c = ref.current!;
    const escala = window.devicePixelRatio || 1;
    c.width = c.offsetWidth * escala;
    c.height = c.offsetHeight * escala;
    const ctx = c.getContext('2d')!;
    ctx.scale(escala, escala);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#1d2522';
  }, []);

  const ponto = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };

  function inicio(e: React.PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    desenhando.current = true;
    const ctx = ref.current!.getContext('2d')!;
    const [x, y] = ponto(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!desenhando.current) return;
    const ctx = ref.current!.getContext('2d')!;
    const [x, y] = ponto(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    tracou.current = true;
  }

  function fim() {
    if (!desenhando.current) return;
    desenhando.current = false;
    if (tracou.current) onChange(ref.current!.toDataURL('image/png'));
  }

  function limpar() {
    const c = ref.current!;
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height);
    tracou.current = false;
    onChange('');
  }

  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="rotulo mb-0">{rotulo}</span>
        <button type="button" onClick={limpar} className="text-sm text-marca">Limpar</button>
      </div>
      <canvas
        ref={ref}
        aria-label={rotulo}
        className="h-32 w-full touch-none rounded-lg border border-dashed border-apagado bg-white"
        onPointerDown={inicio}
        onPointerMove={move}
        onPointerUp={fim}
        onPointerLeave={fim}
      />
    </div>
  );
}
