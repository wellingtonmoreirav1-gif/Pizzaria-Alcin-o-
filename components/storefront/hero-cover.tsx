'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Primeira dobra: a arte do Alcinão (logo e personagem) sobre madeira escura, estilo
 * restaurante, por baixo do cabeçalho transparente. Igual nos dois temas. Mede a altura do
 * cabeçalho e avisa quando o topo já passou (o cabeçalho volta ao normal).
 * Ver docs/LOGO-E-IMAGENS.md.
 */
export function HeroCover({ children }: { children: ReactNode }) {
  const stageRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    let headerH = 0;
    const measureHeader = () => {
      headerH = document.querySelector('header')?.getBoundingClientRect().height ?? 0;
      stage.style.setProperty('--header-h', `${Math.round(headerH)}px`);
    };
    const markDone = () => {
      const done = stage.getBoundingClientRect().bottom <= headerH + 1;
      if ((stage.dataset.done === 'true') !== done) stage.dataset.done = String(done);
    };
    measureHeader();
    markDone();
    // Página pronta para tocar (os testes esperam por isto antes de clicar).
    stage.dataset.ready = 'true';
    window.addEventListener('scroll', markDone, { passive: true });
    window.addEventListener('resize', measureHeader);
    return () => {
      window.removeEventListener('scroll', markDone);
      window.removeEventListener('resize', measureHeader);
    };
  }, []);

  return (
    <section
      ref={stageRef}
      aria-label="Apresentação"
      data-hero
      className="faixa bg-madeira relative isolate -mt-[var(--header-h)] overflow-hidden [--header-h:114px] sm:[--header-h:73px]"
      data-testid="hero"
    >
      <div className="relative mx-auto max-w-7xl px-4 pt-[calc(var(--header-h)+1rem)] sm:px-6 lg:flex lg:min-h-[min(var(--app-h-stable),46rem)] lg:flex-col lg:justify-end lg:pt-[var(--header-h)]">
        {children}
      </div>
    </section>
  );
}
