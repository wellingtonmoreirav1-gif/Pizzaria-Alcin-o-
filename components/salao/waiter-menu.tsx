'use client';

import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import type { Catalog, CatalogProduct } from '@/types/catalog';
import { isProductOrderable, startingPrice, unavailableReason } from '@/lib/pricing';
import { formatBRL } from '@/lib/money';
import { cn, normalizeSearch } from '@/lib/utils';
import { useProductDialog } from '@/components/storefront/product-dialog-context';

const REASON: Record<NonNullable<ReturnType<typeof unavailableReason>>, string> = {
  price: 'Preço em conferência',
  soldout: 'Esgotado',
  period: 'Fora do período',
  today: 'Hoje não tem',
};

/**
 * Cardápio do garçom: lista compacta (nome e preço), busca e categorias. Tocar no item usa o
 * mesmo montador do site (tamanho, sabores, borda, observação) e põe no pedido da mesa.
 */
export function WaiterMenu({ catalog, now }: { catalog: Catalog; now: Date }) {
  const dialog = useProductDialog();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);

  const categories = useMemo(
    () => catalog.categories.filter((c) => catalog.products.some((p) => p.categoryId === c.id)),
    [catalog.categories, catalog.products],
  );
  const term = normalizeSearch(query);
  const visible = catalog.products.filter(
    (p) => (!category || p.categoryId === category) && (!term || normalizeSearch(`${p.name} ${p.shortDescription ?? ''} ${p.categoryName}`).includes(term)),
  );
  const groups = categories
    .map((c) => ({ category: c, products: visible.filter((p) => p.categoryId === c.id).sort((a, b) => a.sortOrder - b.sortOrder) }))
    .filter((g) => g.products.length > 0);

  return (
    <div className="space-y-4">
      <label className="glass flex h-12 items-center gap-3 rounded-2xl px-4 focus-within:ring-2 focus-within:ring-gold">
        <Search className="size-5 shrink-0 text-muted" aria-hidden />
        <span className="sr-only">Buscar no cardápio</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar: calabresa, coca, marmitex…"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
          enterKeyHint="search"
        />
        {query ? (
          <button type="button" onClick={() => setQuery('')} className="grid size-9 place-items-center rounded-full" aria-label="Limpar busca">
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </label>

      <fieldset className="-mx-4 flex min-w-0 gap-2 overflow-x-auto border-0 px-4 pb-1 scrollbar-none">
        <legend className="sr-only">Categorias</legend>
        <Chip pressed={category === null} onClick={() => setCategory(null)}>
          Tudo
        </Chip>
        {categories.map((c) => (
          <Chip key={c.id} pressed={category === c.id} onClick={() => setCategory(category === c.id ? null : c.id)}>
            {c.name}
          </Chip>
        ))}
      </fieldset>

      {groups.length === 0 ? (
        <p className="rounded-2xl bg-surface px-4 py-6 text-center text-muted">Nada encontrado com “{query}”.</p>
      ) : (
        groups.map((g) => (
          <section key={g.category.id} aria-labelledby={`cat-${g.category.id}`}>
            <h3 id={`cat-${g.category.id}`} className="mb-2 text-sm font-bold uppercase tracking-[0.12em] text-gold">
              {g.category.name}
            </h3>
            <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-surface">
              {g.products.map((p) => (
                <MenuRow key={p.id} product={p} now={now} onPick={() => dialog.quickAdd(p, catalog.fetchedAt)} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function MenuRow({ product, now, onPick }: { product: CatalogProduct; now: Date; onPick: () => void }) {
  const orderable = isProductOrderable(product, now);
  const reason = unavailableReason(product, now);
  const price = startingPrice(product, now);
  const from = product.variants.length > 1 || product.kind === 'pizza';
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        disabled={!orderable}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors duration-150 hover:bg-white/[0.04] disabled:opacity-55"
        data-testid="waiter-menu-item"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold leading-tight">{product.name}</span>
          {product.shortDescription ? <span className="mt-0.5 line-clamp-1 block text-sm text-muted">{product.shortDescription}</span> : null}
        </span>
        <span className="shrink-0 text-right">
          {!orderable && reason ? (
            <span className="text-sm font-semibold text-muted">{REASON[reason]}</span>
          ) : price ? (
            <span className="font-semibold tabular-nums text-gold">
              {from ? <span className="block text-[0.7rem] font-normal text-muted">a partir de</span> : null}
              {formatBRL(price.current)}
            </span>
          ) : null}
        </span>
        {orderable ? (
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-600 text-white" aria-hidden>
            <Plus className="size-5" />
          </span>
        ) : null}
      </button>
    </li>
  );
}

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        'h-10 shrink-0 rounded-full px-4 text-sm font-semibold ring-1 transition-colors duration-150',
        pressed ? 'bg-fish text-barbecue ring-fish' : 'bg-surface text-fg ring-line hover:ring-muted',
      )}
    >
      {children}
    </button>
  );
}
