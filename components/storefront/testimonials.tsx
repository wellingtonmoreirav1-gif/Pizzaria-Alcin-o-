import Image from 'next/image';
import type { PublicReview } from '@/types/settings';
import { cn } from '@/lib/utils';
import { ReviewCarousel } from './review-carousel';
import { CommentBox } from './comment-box';

/**
 * Fotos dos lados, em círculos (como na referência do dono). São fotos do PRÓPRIO Alcinão
 * (história e destaque da semana): decoram a seção e não representam quem comentou.
 */
const PHOTOS: { src: string; className: string; size: number }[] = [
  { src: '/historia/capa-das-cinzas.webp', className: 'left-[4%] top-[18%]', size: 76 },
  { src: '/historia/video-2.webp', className: 'left-[12%] top-[6%]', size: 52 },
  { src: '/historia/video-3.webp', className: 'left-[9%] top-[42%]', size: 104 },
  { src: '/destaques/x-frango-poster.webp', className: 'right-[9%] top-[12%]', size: 112 },
  { src: '/historia/video-4.webp', className: 'right-[3%] top-[34%]', size: 64 },
  { src: '/historia/video-2.webp', className: 'right-[13%] top-[52%]', size: 48 },
];

function Bubble({ src, size, className }: { src: string; size: number; className?: string }) {
  return (
    <span
      className={cn('relative block shrink-0 overflow-hidden rounded-full bg-mist shadow-[var(--shadow-card)] ring-4 ring-[var(--page-bg)]', className)}
      style={{ width: size, height: size }}
    >
      <Image src={src} alt="" fill sizes={`${size}px`} className="object-cover" />
    </span>
  );
}

/**
 * Comentários: depoimentos aprovados pela equipe no centro, fotos em círculo dos lados e a
 * barra para o cliente comentar (pede login). Tudo passa pela moderação (Painel → Avaliações).
 */
export function Testimonials({ reviews }: { reviews: PublicReview[] }) {
  return (
    <section id="comentarios" aria-labelledby="comentarios-titulo" className="relative scroll-mt-28 overflow-hidden py-16 sm:py-24">
      <div aria-hidden className="pointer-events-none hidden lg:block">
        {PHOTOS.map((p, i) => (
          <Bubble key={i} src={p.src} size={p.size} className={cn('absolute', p.className)} />
        ))}
      </div>
      <div className="relative mx-auto max-w-2xl px-4 text-center sm:px-6">
        <div aria-hidden className="mb-6 flex items-center justify-center -space-x-3 lg:hidden">
          {PHOTOS.slice(0, 5).map((p, i) => (
            <Bubble key={i} src={p.src} size={i === 2 ? 72 : 52} />
          ))}
        </div>
        <p className="font-display text-xl italic text-gold sm:text-2xl">Comentários</p>
        <h2 id="comentarios-titulo" className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          O que dizem do Alcinão
        </h2>
        <div className="mt-8">
          {reviews.length > 0 ? (
            <ReviewCarousel reviews={reviews.slice(0, 12)} />
          ) : (
            <p className="text-pretty text-lg text-muted">Ainda não há comentários por aqui. Pediu no Alcinão? Seja o primeiro a contar como foi!</p>
          )}
        </div>
        {/* Linha com "balão" embaixo do depoimento, como na referência. */}
        <svg aria-hidden viewBox="0 0 320 24" className="mx-auto mt-6 h-6 w-72 text-brand-600" fill="none">
          <path d="M0 4 H112 L120 20 L132 4 H320" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
        <CommentBox />
      </div>
    </section>
  );
}
