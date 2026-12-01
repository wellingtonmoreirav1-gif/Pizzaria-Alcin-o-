'use client';

import { useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Faixa de promoção em carrossel ("feed"): destaque da semana + banners do painel. Desliza com o
 * dedo (rolagem com encaixe), tem setas e pontos; sem troca automática (quem olha decide).
 * Bordas curvas em cima e embaixo, como na referência do dono.
 */
export function PromoCarousel({ slides }: { slides: { key: string; node: ReactNode }[] }) {
  const trackRef = useRef<HTMLUListElement>(null);
  const [index, setIndex] = useState(0);
  const n = slides.length;
  if (n === 0) return null;

  const goTo = (i: number) => {
    const track = trackRef.current;
    if (!track) return;
    const next = (i + n) % n;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({ left: next * track.clientWidth, behavior: reduce ? 'auto' : 'smooth' });
    setIndex(next);
  };
  const onScroll = () => {
    const track = trackRef.current;
    if (!track || !track.clientWidth) return;
    const i = Math.round(track.scrollLeft / track.clientWidth);
    if (i !== index) setIndex(i);
  };

  return (
    <section aria-label="Promoções e destaques" aria-roledescription="carrossel" className="faixa curva-ambas relative bg-brand-700 py-12 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <ul ref={trackRef} onScroll={onScroll} className="flex snap-x snap-mandatory overflow-x-auto scrollbar-none">
          {slides.map((s, i) => (
            <li key={s.key} className="w-full shrink-0 snap-center px-0.5" aria-roledescription="slide" aria-label={`${i + 1} de ${n}`}>
              {s.node}
            </li>
          ))}
        </ul>
        {n > 1 ? (
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => goTo(index - 1)}
              className="grid size-11 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
              aria-label="Destaque anterior"
            >
              <ChevronLeft className="size-6" aria-hidden />
            </button>
            <div className="flex gap-1">
              {slides.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => goTo(i)}
                  className="grid size-6 place-items-center"
                  aria-label={`Ver destaque ${i + 1} de ${n}`}
                  aria-current={i === index ? 'true' : undefined}
                >
                  <span className={cn('size-2.5 rounded-full transition-colors', i === index ? 'bg-white' : 'bg-white/40')} />
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              className="grid size-11 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
              aria-label="Próximo destaque"
            >
              <ChevronRight className="size-6" aria-hidden />
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
