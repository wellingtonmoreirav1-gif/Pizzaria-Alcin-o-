'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Catalog, CatalogCategory, CatalogProduct } from '@/types/catalog';
import type { PublicBanner } from '@/types/settings';
import { formatBRL, type Cents } from '@/lib/money';
import { hasActivePromotion, isProductOrderable } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import { cn } from '@/lib/utils';
import { ProductImage } from '@/components/ui/product-image';
import { ProductRail } from './product-rail';
import { BannerStrip } from './banner-strip';
import { WeeklyFeature, type WeeklyFeatureConfig } from './weekly-feature';
import { HOME_HIDDEN_CATEGORIES, MENU_GROUPS, groupOfCategory } from '@/lib/catalog/groups';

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

interface CategoryCard {
  category: CatalogCategory;
  products: CatalogProduct[];
  /** Pedido passo a passo já no tipo escolhido: tamanho → opções (pratos sem tamanho vão direto às opções). */
  href: string;
}

/**
 * Página inicial: todas as categorias (não o cardápio inteiro). Tocar numa categoria leva ao
 * pedido passo a passo já com o tipo escolhido: primeiro o tamanho (quando existe) e depois
 * as opções. Categorias novas do painel, fora dos grupos, abrem filtradas no cardápio completo.
 * Bebidas ficam fora (são oferecidas no carrinho); bordas e molhos não se pedem sozinhos.
 */
export function HomeCategories({ catalog }: { catalog: Catalog }) {
  const productsOf = (c: CatalogCategory) => catalog.products.filter((p) => p.categoryId === c.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const grouped = MENU_GROUPS.flatMap((g) =>
    g.slugs
      .map((slug) => catalog.categories.find((c) => c.slug === slug))
      .filter((c): c is CatalogCategory => Boolean(c))
      .map((category) => ({ category, href: g.slugs.length > 1 ? `${g.path}?tipo=${category.slug}` : g.path })),
  );
  const others = catalog.categories
    .filter((c) => c.sectionType === 'products' && !groupOfCategory(c.slug) && !HOME_HIDDEN_CATEGORIES.includes(c.slug))
    .map((category) => ({ category, href: `/cardapio?categoria=${category.slug}` }));
  const cards: CategoryCard[] = [...grouped, ...others].map((c) => ({ ...c, products: productsOf(c.category) })).filter((c) => c.products.length > 0);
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
            {cards.map(({ category, products, href }, i) => {
              const cover = products.find((p) => p.imageUrl) ?? products[0];
              const price = fromPrice(products);
              const featured = i === 0;
              return (
                <li
                  key={category.id}
                  className={cn(
                    'group relative isolate flex flex-col overflow-hidden rounded-[var(--radius-card)] shadow-[var(--shadow-card)] ring-1 transition-transform duration-200 ease-[cubic-bezier(0.2,0.7,0.2,1)] hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0',
                    featured ? 'faixa col-span-2 bg-brand-600 ring-brand-700 lg:row-span-2' : 'bg-surface ring-line',
                  )}
                  data-testid="home-category"
                >
                  {cover ? (
                    <ProductImage
                      src={cover.imageUrl}
                      alt={null}
                      name=""
                      sizes={featured ? '(max-width: 1024px) 100vw, 50vw' : '(max-width: 1024px) 50vw, 25vw'}
                      className={cn('pointer-events-none', featured ? 'aspect-[16/9] lg:aspect-auto lg:flex-1' : 'aspect-[16/10]')}
                    />
                  ) : null}
                  <div className={cn('flex flex-col gap-1 p-4', featured && 'sm:p-6')}>
                    <Link
                      href={href}
                      className={cn(
                        'font-display font-bold leading-tight tracking-tight after:absolute after:inset-0 after:z-10 after:rounded-[var(--radius-card)]',
                        featured ? 'text-3xl sm:text-4xl' : 'text-lg sm:text-2xl',
                      )}
                    >
                      {category.name}
                    </Link>
                    <p className={cn('flex items-center gap-1.5 text-sm font-semibold', featured ? 'text-white' : 'text-gold')}>
                      {products.length} {products.length === 1 ? 'opção' : 'opções'}
                      <ArrowRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                    </p>
                    {price != null ? (
                      <p className={cn('text-sm', featured ? 'text-white/90' : 'text-muted')}>
                        a partir de <span className="font-semibold tabular-nums">{formatBRL(price)}</span>
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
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
 * Faixa de promoção da página inicial: destaque da semana, banners cadastrados no painel
 * (Painel → Banners) e produtos em promoção.
 */
export function HomePromos({ catalog, banners }: { catalog: Catalog; banners: PublicBanner[] }) {
  const now = useNow(catalog.fetchedAt);
  const weeklyProduct = catalog.products.find((p) => p.slug === WEEKLY_FEATURE.productSlug);
  const promos = catalog.products.filter((p) => isProductOrderable(p, now) && hasActivePromotion(p, now));
  return (
    <>
      <WeeklyFeature config={WEEKLY_FEATURE} product={weeklyProduct} fetchedAt={catalog.fetchedAt} />
      <BannerStrip banners={banners} now={now} />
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
