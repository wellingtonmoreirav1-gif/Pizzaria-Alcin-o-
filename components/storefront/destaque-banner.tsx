import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { PublicBanner } from '@/types/settings';
import { BannerSlide } from './banner-slide';

/**
 * Seção "Destaques" da página inicial com a imagem larga do painel (Painel → Banners →
 * Destaques): uma imagem só, 1101 × 353, inteira no computador e no celular (nada é
 * cortado: a caixa tem a mesma proporção da arte). Tocar na imagem abre o link do banner.
 */
export function DestaqueBanner({ banner }: { banner: PublicBanner }) {
  const href = banner.ctaHref;
  const image = (
    <div className="relative aspect-[1101/353] overflow-hidden rounded-[1.1rem] bg-ink-900 shadow-[0_24px_60px_-32px_rgb(0_0_0/0.9)] ring-1 ring-white/8 sm:rounded-[1.5rem]">
      <div className="size-full transition-transform duration-500 ease-[var(--ease-out-soft)] group-hover/slide:scale-[1.015] motion-reduce:transition-none">
        <BannerSlide banner={banner} mode="destaque" />
      </div>
    </div>
  );
  const linkClass =
    'group/slide block rounded-[1.1rem] outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 sm:rounded-[1.5rem]';

  return (
    <section id="destaques" aria-labelledby="destaques-titulo" className="scroll-mt-28 pt-10 sm:pt-14" data-testid="destaque-banner">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-4 flex items-end justify-between gap-4 sm:mb-6">
          <h2 id="destaques-titulo" className="font-display text-[1.75rem] font-extrabold leading-tight tracking-tight sm:text-4xl">
            Destaques
          </h2>
          <Link
            href="/cardapio"
            className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-3 text-sm font-semibold text-gold transition-colors duration-150 hover:bg-white/5 sm:px-4"
          >
            Ver todos <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
        {href?.startsWith('https://') ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
            {image}
          </a>
        ) : href ? (
          <Link href={href} className={linkClass}>
            {image}
          </Link>
        ) : (
          image
        )}
      </div>
    </section>
  );
}
