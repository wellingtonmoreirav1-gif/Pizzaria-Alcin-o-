import { Search } from 'lucide-react';
import Link from 'next/link';
import { getActiveBanners, getApprovedReviews, getBestSellerIds, getCatalog, getOperation } from '@/lib/catalog/queries';
import { bannerAlt } from '@/lib/banners';
import { HeroCarousel, type HeroSlide } from '@/components/storefront/hero-carousel';
import { BannerSlide } from '@/components/storefront/banner-slide';
import { BrandSlide } from '@/components/storefront/brand-slide';
import { CategoryShortcuts } from '@/components/storefront/category-shortcuts';
import { HomeShowcase } from '@/components/storefront/home-showcase';
import { ReviewsSection } from '@/components/storefront/info-sections';
import { StoryTimeline } from '@/components/storefront/story-timeline';
import { ClosingInfo } from '@/components/storefront/closing-info';
import { EmptyState, Notice } from '@/components/ui/feedback';
import { RestaurantJsonLd } from '@/components/storefront/json-ld';
import { WhatsAppCta } from '@/components/storefront/whatsapp-cta';

export default async function HomePage() {
  const [{ data: catalog, error }, { data: operation }, banners, reviews, bestSellerIds] = await Promise.all([
    getCatalog(),
    getOperation(),
    getActiveBanners(),
    getApprovedReviews(),
    getBestSellerIds(),
  ]);
  const s = operation.settings;
  const city = `${s.city ?? 'São Bento'} (${s.state ?? 'PB'})`;
  // Frase própria do painel (Configurações → Chamada principal); a do cadastro inicial não aparece.
  const tagline = s.heroTitle && s.heroTitle !== 'Seu próximo sabor favorito está aqui.' ? s.heroTitle : null;

  // Banners do painel (Gerenciar banners), na ordem escolhida. Sem nenhum no ar, entra o banner da marca.
  const slides: HeroSlide[] = [
    ...banners.map((b, i) => ({
      id: b.id,
      label: b.title ?? bannerAlt(b),
      href: b.ctaHref,
      startsAt: b.startsAt,
      endsAt: b.endsAt,
      content: <BannerSlide banner={b} priority={i === 0} />,
    })),
    {
      id: 'marca',
      label: `Pizzaria Alcinão em ${city}`,
      href: '/cardapio',
      fallback: true,
      content: <BrandSlide city={city} tagline={tagline} priority={banners.length === 0} />,
    },
  ];

  return (
    <>
      <RestaurantJsonLd settings={s} hours={operation.hours.hours} />
      <h1 className="sr-only">Pizzaria Alcinão — pizzaria e churrascaria em {city}</h1>
      <div className="mx-auto max-w-7xl px-2.5 pt-3 sm:px-4 md:pt-5 xl:px-0">
        <HeroCarousel slides={slides} fetchedAt={catalog.fetchedAt} />
      </div>

      <section aria-label="Comece seu pedido" className="mx-auto max-w-7xl px-4 pt-7 sm:px-6 sm:pt-10">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-sm font-semibold text-white/60">Bateu a fome?</p>
            <p className="font-display text-[2rem] font-extrabold leading-[1.05] tracking-tight sm:text-5xl">
              Peça agora, <span className="text-gold">sem complicação.</span>
            </p>
          </div>
          <Link
            href="/cardapio?buscar=1"
            className="glass flex h-14 w-full items-center gap-3 rounded-2xl px-4 text-left text-[0.95rem] text-white/55 transition-colors duration-150 hover:text-white/80 md:w-[26rem]"
          >
            <Search className="size-5 text-white/70" aria-hidden />
            Buscar pizza, lanche, prato…
          </Link>
        </div>
        <div className="mt-6">
          <CategoryShortcuts />
        </div>
      </section>

      {error ? (
        <div className="mx-auto max-w-3xl px-4 pt-8">
          <Notice tone="warning" title="Cardápio temporariamente indisponível">
            {error}
          </Notice>
        </div>
      ) : null}
      {catalog.products.length === 0 && !error ? (
        <div className="mx-auto max-w-3xl px-4 py-16">
          <EmptyState title="Cardápio em preparação">O cardápio completo será publicado em breve.</EmptyState>
        </div>
      ) : (
        <HomeShowcase catalog={catalog} bestSellerIds={bestSellerIds} />
      )}
      <ReviewsSection reviews={reviews} />
      {/* Fim da página: história → o que é bom saber → WhatsApp. */}
      <StoryTimeline />
      <ClosingInfo delivery={s.deliveryEnabled} hours={operation.hours.hours} />
      <WhatsAppCta settings={s} />
    </>
  );
}
