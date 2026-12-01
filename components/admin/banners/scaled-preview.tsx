'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Mostra o conteúdo no tamanho real de uma tela (ex.: 1280 px de largura no computador) e
 * reduz por igual para caber na moldura. Assim a prévia fica idêntica ao site, com o texto
 * na mesma posição e proporção, só que menor.
 */
export function ScaledPreview({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const measure = () => setScale(el.clientWidth / width);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);
  return (
    <div ref={frame} className="relative w-full overflow-hidden" style={{ aspectRatio: `${width} / ${height}` }}>
      {scale > 0 ? (
        <div className="absolute left-0 top-0 origin-top-left" style={{ width, height, transform: `scale(${scale})` }}>
          {children}
        </div>
      ) : null}
    </div>
  );
}
