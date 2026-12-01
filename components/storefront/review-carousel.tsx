'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import type { PublicReview } from '@/types/settings';
import { cn } from '@/lib/utils';

/**
 * Um depoimento por vez, com setas e pontos (sem troca automática: quem lê decide).
 * Só mostra comentários reais aprovados pela equipe.
 */
export function ReviewCarousel({ reviews }: { reviews: PublicReview[] }) {
  const [index, setIndex] = useState(0);
  const n = reviews.length;
  const review = reviews[index] ?? reviews[0];
  if (!review) return null;
  const go = (delta: number) => setIndex((i) => (i + delta + n) % n);

  return (
    <div className="flex items-center gap-2 sm:gap-4">
      {n > 1 ? (
        <button
          type="button"
          onClick={() => go(-1)}
          className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-mist hover:text-fg"
          aria-label="Comentário anterior"
        >
          <ChevronLeft className="size-6" aria-hidden />
        </button>
      ) : null}
      <figure key={review.id} className="min-w-0 flex-1 motion-safe:animate-[var(--animate-fade)]" aria-live="polite">
        <div className="flex justify-center gap-0.5" role="img" aria-label={`${review.rating} de 5 estrelas`}>
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} className={cn('size-5', i < review.rating ? 'fill-gold text-gold' : 'text-line')} aria-hidden />
          ))}
        </div>
        {review.comment ? (
          <blockquote className="mt-4 text-pretty text-lg leading-relaxed text-muted-strong [overflow-wrap:anywhere] sm:text-xl">“{review.comment}”</blockquote>
        ) : null}
        <figcaption className="mt-4 font-display text-xl italic">
          {review.authorName}
          {review.isVerified ? <span className="ml-2 font-sans text-xs not-italic text-muted">· pedido verificado</span> : null}
        </figcaption>
      </figure>
      {n > 1 ? (
        <button
          type="button"
          onClick={() => go(1)}
          className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-mist hover:text-fg"
          aria-label="Próximo comentário"
        >
          <ChevronRight className="size-6" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}
