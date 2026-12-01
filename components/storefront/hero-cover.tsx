'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { CurvedEdge } from './curved-edge';

/**
 * Primeira dobra: faixa vermelha da marca com formas suaves e borda curva embaixo, por baixo
 * do cabeçalho transparente. Igual nos dois temas (a curva acompanha a cor da página). Mede a
 * altura do cabeçalho e avisa quando o topo já passou (o cabeçalho volta ao normal).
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
      className="relative isolate -mt-[var(--header-h)] overflow-hidden bg-brand-600 [--header-h:114px] sm:[--header-h:73px]"
      data-testid="hero"
    >
      {/* Formas suaves no vermelho (tons da própria marca, sem degradê). */}
      <div className="pointer-events-none absolute -left-48 -top-48 -z-10 size-[36rem] rounded-full bg-brand-700/55" aria-hidden />
      <div className="pointer-events-none absolute -right-40 top-1/3 -z-10 size-[30rem] rounded-full bg-brand-500/35" aria-hidden />
      <div className="faixa relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-[calc(var(--header-h)+1rem)] sm:px-6 sm:pb-16 lg:flex lg:min-h-[min(var(--app-h-stable),52rem)] lg:flex-col lg:justify-end lg:pb-20 lg:pt-[var(--header-h)]">
        {children}
      </div>
      <CurvedEdge side="bottom" className="z-0" />
    </section>
  );
}
