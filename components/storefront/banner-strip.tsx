import Image from 'next/image';
import Link from 'next/link';
import type { PublicBanner } from '@/types/settings';
import { PromoSlide } from './promo-slide';

/** Banners ativos dentro do período configurado (ofertas vencidas não aparecem). */
export function activeBanners(banners: PublicBanner[], now: Date): PublicBanner[] {
  return banners.filter((b) => (!b.startsAt || new Date(b.startsAt) <= now) && (!b.endsAt || new Date(b.endsAt) > now));
}

/**
 * Banner cadastrado em Painel → Banners, como slide da faixa de promoção (título, texto, botão
 * e a foto enviada). Foto 4:3 para ficar do mesmo tamanho dos outros slides.
 */
export function BannerSlide({ banner: b }: { banner: PublicBanner }) {
  return (
    <PromoSlide
      titleId={`banner-${b.id}`}
      title={b.title}
      subtitle={b.body}
      cta={
        b.ctaLabel ? (
          b.ctaHref ? (
            <Link href={b.ctaHref} className="inline-flex h-12 items-center rounded-full bg-white px-6 text-sm font-semibold text-ink-950 hover:bg-white/90">
              {b.ctaLabel}
            </Link>
          ) : (
            <span className="inline-flex h-12 items-center rounded-full bg-white px-6 text-sm font-semibold text-ink-950">{b.ctaLabel}</span>
          )
        ) : null
      }
      media={
        b.imageUrl ? (
          <Image src={b.imageUrl} alt={b.imageAlt ?? ''} fill sizes="(max-width: 768px) 92vw, 640px" className="object-cover" />
        ) : (
          <div className="absolute inset-0 bg-brand-700" aria-hidden />
        )
      }
    />
  );
}
