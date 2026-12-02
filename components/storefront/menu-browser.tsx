'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { Catalog } from '@/types/catalog';
import { hasActivePromotion, isProductOrderable } from '@/lib/pricing';
import { normalizeSearch, cn } from '@/lib/utils';
import { useNow } from '@/lib/use-now';
import { EmptyState } from '@/components/ui/feedback';
import { ProductCard } from './product-card';
import { DRINK_CATEGORY, MENU_HIDDEN_CATEGORIES } from '@/lib/catalog/groups';
import { OptionInfoSection } from './option-info-section';

type Collection = 'promocoes' | 'mais-vendidos' | null;

/**
 * Lista do cardápio com busca e filtros. `scope` limita a algumas categorias (ex.: a
 * página /pizzas mostra só as de pizza, cada uma na sua seção); `basePath` é a página
 * onde os filtros ficam na URL.
 */
export function MenuBrowser({
  catalog,
  bestSellerIds,
  scope,
  basePath = '/cardapio',
}: {
  catalog: Catalog;
  bestSellerIds: string[];
  scope?: string[];
  basePath?: string;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const now = useNow(catalog.fetchedAt);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(params.get('q') ?? '');
  const category = params.get('categoria');
  const collection = (params.get('colecao') as Collection) ?? null;
  const [onlyAvailable, setOnlyAvailable] = useState(params.get('disponiveis') === '1');
  const [tag, setTag] = useState<string | null>(params.get('tag'));

  useEffect(() => {
    if (params.get('buscar') === '1') searchRef.current?.focus();
  }, [params]);

  function setParam(updates: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    next.delete('buscar');
    for (const [k, v] of Object.entries(updates)) {
      if (v === null || v === '') next.delete(k);
      else next.set(k, v);
    }
    router.replace(`${basePath}${next.size ? `?${next}` : ''}`, { scroll: false });
  }

  const groupsById = new Map(catalog.sharedGroups.map((g) => [g.id, g]));
  // Bebidas ficam fora do cardápio, exceto quando pedidas pelo atalho "Bebidas" (?categoria=bebidas).
  const showDrinks = category === DRINK_CATEGORY;
  const hidden = showDrinks ? MENU_HIDDEN_CATEGORIES.filter((h) => h !== DRINK_CATEGORY) : MENU_HIDDEN_CATEGORIES;
  const categories = catalog.categories.filter((c) =>
    (scope && !scope.includes(c.slug)) || hidden.includes(c.slug)
      ? false
      : c.sectionType === 'options'
        ? Boolean(c.sharedGroupId && groupsById.get(c.sharedGroupId)?.values.length)
        : catalog.products.some((p) => p.categoryId === c.id),
  );
  const scopedProducts = useMemo(
    () =>
      catalog.products.filter(
        (p) =>
          (showDrinks || !MENU_HIDDEN_CATEGORIES.includes(p.categorySlug)) &&
          (!scope || scope.includes(p.categorySlug) || (showDrinks && p.categorySlug === DRINK_CATEGORY)),
      ),
    [catalog.products, scope, showDrinks],
  );
  const hasPromos = scopedProducts.some((p) => hasActivePromotion(p, now));
  const tags = [...new Set(scopedProducts.flatMap((p) => p.tags))].sort();
  // Mais vendidos de verdade; sem pedidos suficientes ainda, os destaques escolhidos no painel (igual à página inicial).
  const best = useMemo(
    () => new Set(bestSellerIds.length >= 3 ? bestSellerIds : catalog.products.filter((p) => p.isFeatured).map((p) => p.id)),
    [bestSellerIds, catalog.products],
  );

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    return scopedProducts.filter((p) => {
      if (collection === 'promocoes' && !hasActivePromotion(p, now)) return false;
      if (collection === 'mais-vendidos' && !best.has(p.id)) return false;
      if (onlyAvailable && !isProductOrderable(p, now)) return false;
      if (tag && !p.tags.includes(tag)) return false;
      if (q) {
        const haystack = normalizeSearch(
          [
            p.name,
            p.shortDescription,
            p.description,
            p.categoryName,
            ...p.tags,
            ...p.groups.flatMap((g) => (g.kind === 'flavor' ? g.values.map((v) => v.name) : [])),
          ]
            .filter(Boolean)
            .join(' '),
        );
        if (!q.split(/\s+/).every((word) => haystack.includes(word))) return false;
      }
      return true;
    });
  }, [scopedProducts, category, collection, onlyAvailable, tag, query, now, best]);

  const plainView = !normalizeSearch(query) && !collection && !onlyAvailable && !tag;
  const grouped = categories
    .filter((c) => !category || c.slug === category)
    .map((c) => ({
      category: c,
      group: c.sectionType === 'options' && plainView && c.sharedGroupId ? (groupsById.get(c.sharedGroupId) ?? null) : null,
      products: filtered
        .filter((p) => p.categoryId === c.id)
        .sort((a, b) => Number(isProductOrderable(b, now)) - Number(isProductOrderable(a, now)) || a.sortOrder - b.sortOrder),
    }))
    .filter((g) => g.products.length > 0 || g.group);
  const shownCount = grouped.reduce((n, g) => n + g.products.length, 0);

  const chip = (active: boolean) =>
    cn(
      'inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-sm font-semibold transition-colors',
      active ? 'bg-brand-600 text-white shadow-[0_8px_20px_-10px_rgb(216_48_48/0.9)]' : 'bg-white/6 text-white/85 ring-1 ring-white/8 hover:bg-white/10',
    );

  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
      <div className="sticky top-[4.5rem] z-20 -mx-4 bg-canvas/85 px-4 pb-3 pt-4 backdrop-blur-xl sm:-mx-6 sm:px-6 md:top-[5.25rem]">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            setParam({ q: query });
          }}
          className="relative"
        >
          <label htmlFor="busca" className="sr-only">
            Buscar no cardápio
          </label>
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            ref={searchRef}
            id="busca"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onBlur={() => setParam({ q: query })}
            placeholder={scope ? 'Buscar pizza ou sabor…' : 'Buscar pizza, prato, bebida, sabor…'}
            className="glass h-13 w-full rounded-2xl pl-12 pr-12 text-base placeholder:text-white/45 focus:border-white/25 focus:outline-none focus-visible:outline-3 focus-visible:outline-gold"
            autoComplete="off"
          />
          {query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setParam({ q: null });
              }}
              className="absolute right-1.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full hover:bg-mist"
              aria-label="Limpar busca"
            >
              <X className="size-4" aria-hidden />
            </button>
          ) : null}
        </form>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-none" role="group" aria-label="Filtrar por categoria">
          <button
            type="button"
            className={chip(!category && !collection)}
            aria-pressed={!category && !collection}
            onClick={() => setParam({ categoria: null, colecao: null })}
          >
            {scope ? 'Todas' : 'Tudo'}
          </button>
          {hasPromos ? (
            <button
              type="button"
              className={chip(collection === 'promocoes')}
              aria-pressed={collection === 'promocoes'}
              onClick={() => setParam({ colecao: collection === 'promocoes' ? null : 'promocoes', categoria: null })}
            >
              Promoções
            </button>
          ) : null}
          {scopedProducts.some((p) => best.has(p.id)) ? (
            <button
              type="button"
              className={chip(collection === 'mais-vendidos')}
              aria-pressed={collection === 'mais-vendidos'}
              onClick={() => setParam({ colecao: collection === 'mais-vendidos' ? null : 'mais-vendidos', categoria: null })}
            >
              Mais vendidos
            </button>
          ) : null}
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              className={chip(category === c.slug)}
              aria-pressed={category === c.slug}
              onClick={() => setParam({ categoria: category === c.slug ? null : c.slug, colecao: null })}
            >
              {c.name}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <SlidersHorizontal className="size-4 text-muted" aria-hidden />
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white/5 px-3 ring-1 ring-white/10">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => {
                setOnlyAvailable(e.target.checked);
                setParam({ disponiveis: e.target.checked ? '1' : null });
              }}
              className="size-4 accent-brand-600"
            />
            Somente disponíveis
          </label>
          {tags.length > 0 ? (
            <select
              value={tag ?? ''}
              onChange={(e) => {
                setTag(e.target.value || null);
                setParam({ tag: e.target.value || null });
              }}
              className="h-11 max-w-full rounded-full border border-white/10 bg-surface px-3 text-base"
              aria-label="Filtrar por característica"
            >
              <option value="">Todas as características</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          ) : null}
          <span className="ml-auto text-muted" aria-live="polite">
            {shownCount} {shownCount === 1 ? 'item' : 'itens'}
          </span>
        </div>
      </div>

      {grouped.length === 0 ? (
        <div className="mt-8">
          <EmptyState icon={<Search className="size-6" aria-hidden />} title="Nada encontrado">
            Tente outra palavra ou limpe os filtros.
          </EmptyState>
        </div>
      ) : (
        grouped.map(({ category: c, products, group }) =>
          group ? (
            <OptionInfoSection key={c.id} category={c} group={group} />
          ) : (
            <section key={c.id} id={c.slug} aria-labelledby={`cat-${c.slug}`} className="mt-8 scroll-mt-48">
              <h2 id={`cat-${c.slug}`} className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
                {c.name}
              </h2>
              {c.description ? <p className="mt-1 text-muted">{c.description}</p> : null}
              <ul className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
                {products.map((p) => (
                  <li key={p.id}>
                    <ProductCard
                      product={p}
                      fetchedAt={catalog.fetchedAt}
                      badge={bestSellerIds.length >= 3 && best.has(p.id) ? 'Mais pedido' : undefined}
                      className="h-full"
                    />
                  </li>
                ))}
              </ul>
            </section>
          ),
        )
      )}
    </div>
  );
}
