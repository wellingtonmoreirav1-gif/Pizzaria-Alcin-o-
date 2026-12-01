'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Catalog, CatalogCategory, CatalogProduct } from '@/types/catalog';
import { hasActivePromotion, isProductOrderable } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import { ProductCard } from './product-card';
import { ProductRail } from './product-rail';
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

/**
 * Miolo da página inicial, depois do carrossel e dos atalhos: mais vendidos, promoções,
 * destaque da semana e os catálogos com os produtos. A história e o fechamento vêm depois
 * (app/(site)/page.tsx).
 */
export function HomeShowcase({ catalog, bestSellerIds }: { catalog: Catalog; bestSellerIds: string[] }) {
  const now = useNow(catalog.fetchedAt);
  const weeklyProduct = catalog.products.find((p) => p.slug === WEEKLY_FEATURE.productSlug);
  const visible = catalog.products.filter((p) => !HOME_HIDDEN_CATEGORIES.includes(p.categorySlug));
  const promos = visible.filter((p) => isProductOrderable(p, now) && hasActivePromotion(p, now));
  // Mais vendidos de verdade (pedidos registrados); sem pedidos suficientes, os destaques do painel.
  const byId = new Map(visible.map((p) => [p.id, p]));
  const sold = bestSellerIds.map((id) => byId.get(id)).filter((p): p is CatalogProduct => Boolean(p && isProductOrderable(p, now)));
  const featured = visible.filter((p) => p.isFeatured && isProductOrderable(p, now)).sort((a, b) => (a.featuredOrder ?? 99) - (b.featuredOrder ?? 99));
  const best = sold.length >= 3 ? sold : featured;

  return (
    <>
      <ProductRail
        id="mais-vendidos"
        eyebrow={sold.length >= 3 ? 'Os favoritos da galera' : 'Escolhas da casa'}
        title={sold.length >= 3 ? 'Mais vendidos' : 'Destaques'}
        products={best.slice(0, 8)}
        fetchedAt={catalog.fetchedAt}
        href={sold.length >= 3 ? '/cardapio?colecao=mais-vendidos' : '/cardapio'}
        badges={sold.length >= 3 ? Object.fromEntries(best.slice(0, 3).map((p, i) => [p.id, `${i + 1}º mais pedido`])) : undefined}
        highlight
      />
      <ProductRail
        id="promocoes"
        eyebrow="Por tempo limitado"
        title="Promoções"
        products={promos.slice(0, 8)}
        fetchedAt={catalog.fetchedAt}
        href="/cardapio?colecao=promocoes"
        highlight
      />
      <WeeklyFeature config={WEEKLY_FEATURE} product={weeklyProduct} fetchedAt={catalog.fetchedAt} />
      <HomeCatalogs catalog={catalog} />
    </>
  );
}

interface CatalogSection {
  id: string;
  title: string;
  /** Página do pedido passo a passo (pizzas, lanches, petiscos, pratos). */
  path?: string;
  categories: { category: CatalogCategory; products: CatalogProduct[] }[];
}

/**
 * Catálogos (pizzas, lanches, petiscos, pratos e categorias novas do painel) com os produtos
 * de cada tipo, na ordem do cardápio. Um atalho no topo leva a cada catálogo. Bebidas ficam
 * no carrinho e no atalho "Bebidas"; bordas e molhos não se pedem sozinhos.
 */
function HomeCatalogs({ catalog }: { catalog: Catalog }) {
  const productsOf = (c: CatalogCategory) => catalog.products.filter((p) => p.categoryId === c.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const withProducts = (cats: CatalogCategory[]) => cats.map((category) => ({ category, products: productsOf(category) })).filter((c) => c.products.length > 0);
  const sections: CatalogSection[] = [
    ...MENU_GROUPS.map((g) => ({
      id: `catalogo-${g.key}`,
      title: g.title,
      path: g.path,
      categories: withProducts(g.slugs.map((slug) => catalog.categories.find((c) => c.slug === slug)).filter((c): c is CatalogCategory => Boolean(c))),
    })),
    ...withProducts(catalog.categories.filter((c) => c.sectionType === 'products' && !groupOfCategory(c.slug) && !HOME_HIDDEN_CATEGORIES.includes(c.slug))).map(
      (c) => ({ id: `catalogo-categoria-${c.category.slug}`, title: c.category.name, categories: [c] }),
    ), // id próprio: não colide com os grupos (ex.: categoria "pizzas")
  ].filter((s) => s.categories.length > 0);
  if (sections.length === 0) return null;

  return (
    <section id="cardapio" aria-labelledby="cardapio-titulo" className="scroll-mt-28 pb-6 pt-12 sm:pt-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Cardápio</p>
        <h2 id="cardapio-titulo" className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
          O que você quer hoje?
        </h2>
        {/* Fica grudado embaixo do cabeçalho enquanto a pessoa desce pelos catálogos. */}
        <nav aria-label="Catálogos" className="sticky top-[4.6rem] z-20 -mx-4 mt-5 overflow-x-auto px-4 py-2 scrollbar-none sm:mx-0 sm:px-0 md:top-[5.6rem]">
          <ul className="glass flex w-max gap-1 rounded-full p-1">
            {sections.map((s) => (
              <li key={s.id} className="shrink-0">
                <a
                  href={`#${s.id}`}
                  className="inline-flex h-10 items-center rounded-full px-4 text-[0.95rem] font-semibold text-white/85 transition-colors duration-150 hover:bg-white/10 hover:text-white"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      {sections.map((s) => (
        <div key={s.id} id={s.id} className="mx-auto max-w-7xl scroll-mt-40 px-4 pt-10 sm:px-6 sm:pt-14" data-testid="home-catalog">
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <h3 className="font-display text-3xl font-extrabold tracking-tight sm:text-[2.6rem]">{s.title}</h3>
            {/* Para quem prefere uma pergunta por vez (tipo → tamanho → sabor). */}
            {s.path ? (
              <Link
                href={s.path}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white/5 px-4 text-[0.95rem] font-semibold text-gold ring-1 ring-white/10 transition-colors duration-150 hover:bg-white/10"
              >
                Pedir passo a passo <ArrowRight className="size-4" aria-hidden />
              </Link>
            ) : null}
          </div>
          {s.categories.map(({ category, products }) => (
            <div key={category.id} className="mt-6">
              {/* Com um tipo só (ex.: Petiscos), o nome do catálogo já basta. */}
              {s.categories.length > 1 ? (
                <h4 className="mb-3 flex items-center gap-3 text-lg font-bold text-white/90 sm:text-xl">
                  <span className="h-5 w-1 rounded-full bg-brand-600" aria-hidden />
                  {category.name}
                </h4>
              ) : null}
              <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                {products.map((p) => (
                  <li key={p.id}>
                    <ProductCard product={p} fetchedAt={catalog.fetchedAt} className="h-full" headingAs={s.categories.length > 1 ? 'h5' : 'h4'} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
