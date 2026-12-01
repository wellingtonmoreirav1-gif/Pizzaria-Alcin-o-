'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { CurvedEdge } from './curved-edge';

/**
 * Primeira dobra: faixa vermelha da marca com formas suaves e borda curva embaixo, por baixo
 * do cabeçalho transparente. Igual nos dois temas (a curva acompanha a cor da página). Mede a
 * altura do cabeçalho e avisa quando o topo já passou (o cabeçalho volta ao normal).
 * Ver docs/LOGO-E-IMAGENS.md.
 */
export function HeroCover({ children, overlap = false }: { children: ReactNode; overlap?: boolean }) {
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
      className="relative isolate -mt-[var(--header-h)] overflow-x-clip [--header-h:114px] sm:[--header-h:73px]"
      data-testid="hero"
    >
      {/* Fundo vermelho com formas suaves (tons da própria marca, sem degradê). Com a foto
          principal, o vermelho termina antes e a foto passa da curva (como na referência). */}
      <div
        className={cn('absolute inset-x-0 top-0 -z-10 overflow-hidden bg-brand-600', overlap ? 'bottom-[4rem] sm:bottom-[6rem] lg:bottom-[8rem]' : 'bottom-0')}
        aria-hidden
      >
        <div className="absolute -left-48 -top-48 size-[36rem] rounded-full bg-brand-700/55" />
        <div className="absolute -right-40 top-1/3 size-[30rem] rounded-full bg-brand-500/35" />
        <CurvedEdge side="bottom" />
      </div>
      <div className="faixa relative mx-auto max-w-7xl px-4 pb-10 pt-[calc(var(--header-h)+1.5rem)] sm:px-6 sm:pb-14 lg:pt-[calc(var(--header-h)+2rem)]">
        {children}
      </div>
    </section>
  );
}
