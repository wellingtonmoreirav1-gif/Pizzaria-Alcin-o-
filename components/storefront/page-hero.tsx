import type { ReactNode } from 'react';

/** Título das páginas da loja (cardápio, pizzas, lanches…): cartão escuro com brilho vermelho. */
export function PageHero({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-2.5 pt-3 sm:px-4 md:pt-5 xl:px-0">
      <div className="relative isolate overflow-hidden rounded-[1.75rem] bg-ink-900 px-5 py-8 ring-1 ring-white/8 sm:px-10 sm:py-12 md:rounded-[2rem]">
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-[radial-gradient(60%_120%_at_100%_0%,rgb(200_16_46/0.5),transparent_60%),radial-gradient(40%_80%_at_0%_100%,rgb(255_199_44/0.12),transparent_70%)]"
        />
        <div className="grain absolute inset-0 -z-10 opacity-50" aria-hidden />
        {eyebrow ? <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">{eyebrow}</p> : null}
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-white sm:text-5xl">{title}</h1>
        {children ? <div className="mt-2 max-w-xl text-white/70">{children}</div> : null}
      </div>
    </div>
  );
}
