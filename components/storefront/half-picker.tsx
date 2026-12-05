'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import type { CatalogProduct, CatalogVariant } from '@/types/catalog';
import { formatBRL } from '@/lib/money';
import { cn } from '@/lib/utils';
import { flavorName, HALF_SIZES, isProductOrderable, maxPizzaFlavors, THREE_FLAVOR_SIZES } from '@/lib/pricing';
import { menuGroup } from '@/lib/catalog/groups';

/** Ordem dos tipos como no cardápio (tradicionais, especiais, premium, doces). */
const typeRank = (slug: string) => {
  const i = menuGroup('pizzas').slugs.indexOf(slug);
  return i === -1 ? 99 : i;
};

/** Sabores que podem completar a pizza (outra metade ou outro terço), no mesmo tamanho, agrupados por tipo. */
function halfOptions(product: CatalogProduct, variant: CatalogVariant, pizzas: CatalogProduct[], now: Date) {
  const groups = new Map<string, { name: string; items: { product: CatalogProduct; price: number }[] }>();
  const sorted = [...pizzas].sort((a, b) => typeRank(a.categorySlug) - typeRank(b.categorySlug) || a.sortOrder - b.sortOrder);
  for (const p of sorted) {
    if (p.id === product.id || p.kind !== 'pizza' || !isProductOrderable(p, now)) continue;
    const v = p.variants.find((x) => x.sizeCode === variant.sizeCode && x.isAvailable);
    if (!v) continue;
    const g = groups.get(p.categoryId) ?? { name: p.categoryName, items: [] };
    g.items.push({ product: p, price: v.price });
    groups.set(p.categoryId, g);
  }
  return [...groups.values()];
}

/**
 * "Quantos sabores?": inteira, 2 sabores (M, G, GG e F) ou 3 sabores (GG e F). O cliente
 * escolhe os outros sabores numa lista simples; vale o preço do sabor mais caro.
 * `value` são os outros sabores, na ordem escolhida (0, 1 ou 2).
 */
export function HalfPicker({
  product,
  variant,
  pizzas,
  value,
  onChange,
  now,
}: {
  product: CatalogProduct;
  variant: CatalogVariant | null;
  pizzas: CatalogProduct[];
  value: string[];
  onChange: (otherFlavorIds: string[]) => void;
  now: Date;
}) {
  const [count, setCount] = useState(value.length + 1);
  const [choosing, setChoosing] = useState(false);
  if (product.kind !== 'pizza' || !variant) return null;
  const max = maxPizzaFlavors(product, variant);
  if (max < 2) {
    return (
      <p className="text-sm text-muted">
        Pizza com 2 sabores (metade/metade) nos tamanhos {HALF_SIZES.join(', ')}; 3 sabores na {THREE_FLAVOR_SIZES.join(' e ')}.
      </p>
    );
  }
  const groups = halfOptions(product, variant, pizzas, now);
  if (groups.length === 0) return null;
  const flavors = Math.min(count, max);
  const need = flavors - 1;
  const chosen = value.map((id) => pizzas.find((p) => p.id === id)).filter((p): p is CatalogProduct => Boolean(p));
  const complete = need > 0 && chosen.length === need;
  const showList = need > 0 && (!complete || choosing);
  const part = need >= 2 ? '⅓' : '½';

  function pickCount(n: number) {
    setCount(n);
    setChoosing(false);
    onChange(value.slice(0, n - 1));
  }

  function pickFlavor(id: string) {
    if (need === 1) {
      onChange([id]);
      setChoosing(false);
      return;
    }
    // 3 sabores: toca para marcar ou desmarcar; com os 2 escolhidos, a lista fecha.
    const next = value.includes(id) ? value.filter((x) => x !== id) : [...value, id].slice(0, need);
    onChange(next);
    if (next.length === need) setChoosing(false);
  }

  return (
    <fieldset className="space-y-3" data-testid="half-picker">
      <legend className="mb-2 font-display text-lg font-semibold">Quantos sabores?</legend>
      <div className={cn('grid gap-2', max >= 3 ? 'grid-cols-3' : 'grid-cols-2')}>
        <Choice pressed={flavors === 1} onClick={() => pickCount(1)} title="1 sabor" subtitle="Pizza inteira" />
        <Choice
          pressed={flavors === 2}
          onClick={() => pickCount(2)}
          title="2 sabores"
          subtitle={
            <>
              Metade/
              <wbr />
              metade
            </>
          }
          testId="half-two"
        />
        {max >= 3 ? <Choice pressed={flavors === 3} onClick={() => pickCount(3)} title="3 sabores" subtitle="Um terço cada" testId="half-three" /> : null}
      </div>
      {max === 2 ? <p className="text-sm text-muted">3 sabores: na {THREE_FLAVOR_SIZES.join(' e ')}.</p> : null}

      {complete && !choosing ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-600/15 px-4 py-3 ring-1 ring-brand-500/40" data-testid="half-chosen">
          <p className="font-semibold">{[product, ...chosen].map((p) => `${part} ${flavorName(p.name)}`).join(' + ')}</p>
          <button
            type="button"
            onClick={() => {
              // Com 3 sabores, trocar recomeça a escolha dos outros dois.
              if (need >= 2) onChange([]);
              setChoosing(true);
            }}
            className="shrink-0 text-sm font-semibold text-gold underline underline-offset-4"
          >
            Trocar
          </button>
        </div>
      ) : null}

      {showList ? (
        <div className="space-y-4">
          <p className="text-base font-semibold">
            {need === 1 ? 'A outra metade vai ser de quê?' : `Quais são os outros 2 sabores? (${value.length} de 2)`}
            <span className="block text-sm font-normal text-muted">Vale o preço do sabor mais caro.</span>
          </p>
          {groups.map((g) => (
            <div key={g.name}>
              <p className="mb-2 text-sm font-semibold text-gold">{g.name}</p>
              <ul className="space-y-2">
                {g.items.map(({ product: p, price }) => {
                  const on = value.includes(p.id);
                  return (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => pickFlavor(p.id)}
                        aria-pressed={on}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 text-left ring-1 ring-white/10 transition-colors hover:bg-white/[0.07]',
                          on && 'bg-brand-600/20 ring-2 ring-brand-500',
                        )}
                        data-testid="half-option"
                      >
                        <span className="min-w-0 flex-1 text-lg font-semibold leading-tight">{flavorName(p.name)}</span>
                        <span className="shrink-0 font-semibold tabular-nums text-gold">{formatBRL(price)}</span>
                        {on ? <Check className="size-5 shrink-0 text-gold" aria-hidden /> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </fieldset>
  );
}

function Choice({
  pressed,
  onClick,
  title,
  subtitle,
  testId,
}: {
  pressed: boolean;
  onClick: () => void;
  title: string;
  subtitle: React.ReactNode;
  testId?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        'min-w-0 rounded-2xl px-3.5 py-3 text-left ring-1 transition-colors min-[360px]:px-4',
        pressed ? 'bg-brand-600/20 ring-2 ring-brand-500 shadow-[0_10px_24px_-14px_rgb(216_48_48/0.9)]' : 'bg-white/[0.04] ring-white/10 hover:bg-white/[0.07]',
      )}
      data-testid={testId}
    >
      <span className="block text-lg font-bold">{title}</span>
      <span className="block text-sm text-muted">{subtitle}</span>
    </button>
  );
}
