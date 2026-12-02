'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { FEED_LIMIT, isBannerLive } from '@/lib/banners';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';
import type { PublicBanner } from '@/types/settings';
import { BannerSlide, type BannerSlideData } from './banner-slide';

interface FeedItem {
  id: string;
  href: string | null;
  slide: BannerSlideData;
}

/**
 * Fotos reais da casa, mostradas enquanto a equipe não cadastra fotos do feed no painel
 * (Gerenciar banners → Feed de fotos): o X Frango e dois quadros dos vídeos do restaurante.
 */
const FALLBACK: FeedItem[] = [
  {
    id: 'x-frango',
    href: '/produto/x-frango',
    slide: {
      title: 'X Frango Assado',
      body: 'Frango grelhado, queijo derretido e salada no pão com gergelim.',
      imageUrl: '/destaques/x-frango-poster.webp',
      mobileImageUrl: null,
      imageAlt: 'Lanche de frango grelhado com queijo derretido, alface, tomate e cebola roxa no pão com gergelim',
      focus: { x: 50, y: 50 },
      mobileFocus: { x: 55, y: 50 },
      ctaLabel: 'Pedir agora',
    },
  },
  {
    id: 'pratos',
    href: '/pratos',
    slide: {
      title: 'Pratos da casa',
      body: null,
      imageUrl: '/historia/video-2.webp',
      mobileImageUrl: null,
      imageAlt: 'Prato servido no restaurante, com queijo gratinado e batata frita',
      focus: { x: 50, y: 40 },
      mobileFocus: { x: 50, y: 40 },
      ctaLabel: 'Ver pratos',
    },
  },
  {
    id: 'churrasco',
    href: null,
    slide: {
      title: 'Churrasco na brasa',
      body: 'Rodízio presencial, no restaurante.',
      imageUrl: '/historia/video-3.webp',
      mobileImageUrl: null,
      imageAlt: 'Espetos de churrasco assando na churrasqueira do restaurante',
      focus: { x: 50, y: 45 },
      mobileFocus: { x: 50, y: 45 },
      ctaLabel: null,
    },
  },
];

/**
 * Feed de 3 fotos (formato 4:5, como no Instagram), no lugar do antigo "Destaque da semana".
 * No celular desliza de lado, uma foto por vez com a próxima aparecendo na borda; no
 * computador as 3 ficam lado a lado. Fotos de Painel → Gerenciar banners → Feed de fotos.
 */
export function FeedCarousel({ items, fetchedAt }: { items: PublicBanner[]; fetchedAt: string }) {
  const now = useNow(fetchedAt);
  const live: FeedItem[] = items
    .filter((b) => isBannerLive({ startsAt: b.startsAt, endsAt: b.endsAt }, now))
    .slice(0, FEED_LIMIT)
    .map((b) => ({
      id: b.id,
      href: b.ctaHref,
      // Foto única do feed: o recorte 4:5 usa o enquadramento escolhido no painel.
      slide: { ...b, mobileImageUrl: null, mobileFocus: b.focus },
    }));
  const feed = live.length > 0 ? live : FALLBACK;
  const listRef = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);

  // Indicador acompanha a foto que está mais visível ao deslizar.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setCurrent(Number((e.target as HTMLElement).dataset.index));
      },
      { root: list, threshold: 0.6 },
    );
    for (const el of Array.from(list.children)) observer.observe(el);
    return () => observer.disconnect();
  }, [feed.length]);

  return (
    <section aria-labelledby="feed-titulo" className="pt-12 sm:pt-16" data-testid="feed">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Direto da cozinha</p>
        <h2 id="feed-titulo" className="font-display text-[1.75rem] font-extrabold leading-tight tracking-tight sm:text-4xl">
          Do forno e da brasa
        </h2>
      </div>
      <ul
        ref={listRef}
        className="mx-auto mt-5 flex max-w-7xl snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 scrollbar-none sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible sm:px-6"
        aria-label="Fotos do feed"
      >
        {feed.map((item, i) => {
          const card = (
            <div className="aspect-[4/5] overflow-hidden rounded-[1.6rem] ring-1 ring-white/8 shadow-[0_24px_50px_-28px_rgb(0_0_0/0.95)]">
              <BannerSlide banner={item.slide} mode="mobile" />
            </div>
          );
          return (
            <li key={item.id} data-index={i} className="w-[82%] shrink-0 snap-start sm:w-auto">
              {item.href ? (
                <Link href={item.href} className="group/slide block rounded-[1.6rem]">
                  {card}
                </Link>
              ) : (
                card
              )}
            </li>
          );
        })}
      </ul>
      {/* Indicador só no celular (no computador as 3 fotos já aparecem juntas). */}
      <div className="mt-3 flex justify-center gap-1.5 sm:hidden" aria-hidden>
        {feed.map((item, i) => (
          <span
            key={item.id}
            className={cn('h-1.5 rounded-full bg-white transition-opacity duration-200', i === current ? 'w-6 opacity-100' : 'w-1.5 opacity-35')}
          />
        ))}
      </div>
    </section>
  );
}
