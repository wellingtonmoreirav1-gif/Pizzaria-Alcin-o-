'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Catalog, CatalogProduct } from '@/types/catalog';
import type { PublicBanner } from '@/types/settings';
import { formatBRL, type Cents } from '@/lib/money';
import { hasActivePromotion, isProductOrderable } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';
import { ProductRail } from './product-rail';
import { BannerSlide, activeBanners } from './banner-strip';
import { PromoCarousel } from './promo-carousel';
import { WeeklyFeature, type WeeklyFeatureConfig } from './weekly-feature';

/** Destaque da semana (troque aqui o lanche, o nome e a foto em public/destaques/). */
const WEEKLY_FEATURE: WeeklyFeatureConfig = {
  title: 'X Frango Assado',
  productSlug: 'x-frango',
  image: '/destaques/x-frango-poster.webp',
  video: { mp4: '/destaques/x-frango-loop-v2.mp4', webm: '/destaques/x-frango-loop-v2.webm' },
  imageAlt: 'Lanche de frango grelhado com queijo derretido, alface, tomate e cebola roxa no pão com gergelim',
};

/** Menor preço da categoria ("a partir de"), só com preços conferidos. */
function fromPrice(products: CatalogProduct[]): Cents | null {
  const prices = products
    .filter((p) => p.priceConfirmed)
    .flatMap((p) => (p.variants.length ? p.variants.map((v) => v.price) : p.basePrice != null ? [p.basePrice] : []));
  return prices.length ? (Math.min(...prices) as Cents) : null;
}

/**
 * Cartões da página inicial: só as categorias principais, na ordem pedida pelo dono. Cada um
 * leva ao pedido passo a passo (tamanho e depois sabor; pratos sem tamanho vão direto às
 * opções). A foto é a da categoria em `photoSlug`, enviada em Painel → Fotos e logo → Fotos das
 * categorias; sem ela, usa a foto do primeiro produto.
 */
const HOME_CARDS: { title: string; tagline: string; slugs: string[]; photoSlug: string; href: string }[] = [
  {
    title: 'Pizzas',
    tagline: 'Quentinha e saborosa',
    slugs: ['pizzas-tradicionais', 'pizzas-especiais', 'pizzas-premium', 'pizzas-doces'],
    photoSlug: 'pizzas-tradicionais',
    href: '/pizzas',
  },
  { title: 'Calzones', tagline: 'Fechado e recheado', slugs: ['calzones'], photoSlug: 'calzones', href: '/calzones' },
  { title: 'Pratos', tagline: 'Servem 2 pessoas', slugs: ['pratos-da-casa'], photoSlug: 'pratos-da-casa', href: '/pratos?tipo=pratos-da-casa' },
  {
    title: 'Lanches',
    tagline: 'Feitos na chapa',
    slugs: ['lanches-tradicionais', 'lanches-especiais', 'beirute'],
    photoSlug: 'lanches-tradicionais',
    href: '/lanches',
  },
  { title: 'Lasanhas', tagline: 'Direto do forno', slugs: ['lasanhas'], photoSlug: 'lasanhas', href: '/pratos?tipo=lasanhas' },
  { title: 'Petiscos', tagline: 'Pra dividir', slugs: ['petiscos'], photoSlug: 'petiscos', href: '/petiscos' },
  { title: 'Bebidas', tagline: 'Bem geladas', slugs: ['bebidas'], photoSlug: 'bebidas', href: '/bebidas' },
];

/**
 * Página inicial: as categorias principais em cartões simples (foto, nome e "a partir de"),
 * não o cardápio inteiro. O cardápio completo fica em /cardapio.
 */
export function HomeCategories({ catalog }: { catalog: Catalog }) {
  const productsIn = (slugs: string[]) =>
    catalog.products.filter((p) => catalog.categories.some((c) => c.id === p.categoryId && slugs.includes(c.slug))).sort((a, b) => a.sortOrder - b.sortOrder);
  const cards = HOME_CARDS.map((card) => {
    const products = productsIn(card.slugs);
    const photo = catalog.categories.find((c) => c.slug === card.photoSlug)?.imageUrl ?? products.find((p) => p.imageUrl)?.imageUrl ?? null;
    return { ...card, products, photo, price: fromPrice(products) };
  }).filter((c) => c.products.length > 0);
  if (cards.length === 0) return null;

  return (
    <section id="cardapio" aria-labelledby="cardapio-titulo" className="scroll-mt-32 py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p className="font-display text-xl italic text-gold sm:text-2xl">Escolha por categoria</p>
        <h2 id="cardapio-titulo" className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          O que você quer hoje?
        </h2>
        <p className="mt-2 max-w-2xl text-muted sm:text-lg">Toque numa categoria: você escolhe o tamanho e depois o sabor.</p>
        {/* O cartão inteiro é clicável, mas o nome do link é só o da categoria (testes e leitores de tela). */}
        <nav aria-label="Categorias do cardápio" className="mt-8">
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {cards.map((card, i) => (
              <li
                key={card.title}
                className={cn(
                  'group relative isolate overflow-hidden rounded-[var(--radius-card)] bg-ink-900 text-white shadow-[var(--shadow-card)]',
                  i === 0 ? 'col-span-2 aspect-[2/1]' : 'aspect-square',
                )}
                data-testid="home-category"
              >
                {card.photo ? (
                  <Image
                    src={card.photo}
                    alt=""
                    fill
                    unoptimized={card.photo.endsWith('.svg')}
                    sizes={i === 0 ? '(max-width: 1024px) 100vw, 50vw' : '(max-width: 1024px) 50vw, 25vw'}
                    className="-z-10 object-cover transition-transform duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)] group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                ) : null}
                {/* Escurece o canto do texto para o nome aparecer em qualquer foto. */}
                <div className="absolute inset-0 -z-10 bg-[linear-gradient(160deg,rgb(0_0_0/0.82)_0%,rgb(0_0_0/0.45)_45%,rgb(0_0_0/0.1)_75%)]" aria-hidden />
                <div className="flex h-full flex-col p-4 sm:p-6">
                  <p className="font-display text-base italic text-white sm:text-xl">{card.tagline}</p>
                  <Link
                    href={card.href}
                    className={cn(
                      'font-display font-black uppercase leading-none tracking-tight after:absolute after:inset-0 after:z-10',
                      i === 0 ? 'text-4xl sm:text-6xl' : 'text-2xl sm:text-4xl',
                    )}
                  >
                    {card.title}
                  </Link>
                  {card.price != null ? (
                    <span className="mt-3 w-fit rounded-full bg-brand-600 px-3 py-1.5 text-xs font-bold text-white sm:text-sm">
                      a partir de {formatBRL(card.price)}
                    </span>
                  ) : null}
                  <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-white">
                    Ver opções
                    <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-6 text-center text-sm text-muted">
          Prefere ver tudo de uma vez?{' '}
          <Link href="/cardapio" className="font-semibold text-gold underline underline-offset-4">
            Abrir o cardápio completo
          </Link>
        </p>
      </div>
    </section>
  );
}

/**
 * Faixa de promoção da página inicial: carrossel com o destaque da semana e os banners do
 * painel (Painel → Banners), e depois os produtos em promoção.
 */
export function HomePromos({ catalog, banners }: { catalog: Catalog; banners: PublicBanner[] }) {
  const now = useNow(catalog.fetchedAt);
  const weeklyProduct = catalog.products.find((p) => p.slug === WEEKLY_FEATURE.productSlug);
  const promos = catalog.products.filter((p) => isProductOrderable(p, now) && hasActivePromotion(p, now));
  // "Feed": destaque da semana + até 5 banners do painel (Painel → Banners), todos do mesmo tamanho.
  const slides = [
    { key: 'destaque', node: <WeeklyFeature config={WEEKLY_FEATURE} product={weeklyProduct} fetchedAt={catalog.fetchedAt} /> },
    ...activeBanners(banners, now)
      .slice(0, 5)
      .map((b) => ({ key: b.id, node: <BannerSlide banner={b} /> })),
  ];
  return (
    <>
      <PromoCarousel slides={slides} />
      <ProductRail
        id="promocoes"
        eyebrow="Por tempo limitado"
        title="Promoções"
        products={promos.slice(0, 8)}
        fetchedAt={catalog.fetchedAt}
        href="/cardapio?colecao=promocoes"
        tone="wine"
      />
    </>
  );
}
