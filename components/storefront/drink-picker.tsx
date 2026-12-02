'use client';

import Image from 'next/image';
import { Minus, Plus } from 'lucide-react';
import { useState } from 'react';
import type { CatalogProduct } from '@/types/catalog';
import { formatBRL, type Cents } from '@/lib/money';
import { isProductOrderable, priceLine } from '@/lib/pricing';
import { cn } from '@/lib/utils';

export interface DrinkOption {
  key: string;
  product: CatalogProduct;
  variantId: string | null;
  label: string;
  price: Cents;
}

/** Cada bebida em cada tamanho disponível, com o preço de agora. Sem preço cadastrado, fica de fora. */
export function drinkOptions(drinks: CatalogProduct[], now: Date): DrinkOption[] {
  const options: DrinkOption[] = [];
  for (const product of drinks) {
    if (!isProductOrderable(product, now)) continue;
    const variants = product.variants.length ? product.variants.filter((v) => v.isAvailable) : [null];
    for (const v of variants) {
      const result = priceLine(product, { productId: product.id, variantId: v?.id ?? null, options: {}, quantity: 1 }, { now, openShifts: null });
      if (!result.ok || result.line.unitPrice <= 0) continue;
      options.push({
        key: `${product.id}:${v?.id ?? ''}`,
        product,
        variantId: v?.id ?? null,
        label: v && product.variants.length > 1 ? `${product.name} · ${v.name}` : product.name,
        price: result.line.unitPrice,
      });
    }
  }
  return options;
}

/** Quantidades escolhidas por bebida (chave produto:tamanho) e o total delas. */
export function useDrinkSelection() {
  const [picked, setPicked] = useState<Record<string, number>>({});
  return {
    picked,
    set: (key: string, qty: number) => setPicked((p) => ({ ...p, [key]: Math.max(0, Math.min(30, qty)) })),
    total: (options: DrinkOption[]) => options.reduce((sum, o) => sum + o.price * (picked[o.key] ?? 0), 0) as Cents,
    chosen: (options: DrinkOption[]) => options.filter((o) => (picked[o.key] ?? 0) > 0).map((o) => ({ option: o, quantity: picked[o.key]! })),
  };
}

/**
 * "Vai uma bebida?" dentro da janela do pedido: TODAS as bebidas com preço, para incluir no
 * mesmo pedido com um toque. Nada é adicionado sem o cliente tocar no "+".
 */
export function DrinkPicker({
  options,
  picked,
  onChange,
}: {
  options: DrinkOption[];
  picked: Record<string, number>;
  onChange: (key: string, qty: number) => void;
}) {
  if (options.length === 0) return null;
  return (
    <fieldset className="min-w-0 space-y-2" data-testid="drink-picker">
      <legend className="mb-2 font-display text-lg font-bold">
        Vai uma bebida? <span className="font-sans text-xs font-normal text-white/60">(opcional)</span>
      </legend>
      <ul className="divide-y divide-white/6 overflow-hidden rounded-2xl bg-white/[0.04] ring-1 ring-white/8">
        {options.map((o) => {
          const qty = picked[o.key] ?? 0;
          return (
            <li key={o.key} className={cn('flex items-center gap-3 px-3 py-2.5', qty > 0 && 'bg-gold/10')}>
              <div className="relative size-11 shrink-0 overflow-hidden rounded-xl bg-ink-900">
                {o.product.imageUrl ? (
                  <Image src={o.product.imageUrl} alt="" fill sizes="44px" unoptimized={o.product.imageUrl.endsWith('.svg')} className="object-cover" />
                ) : null}
              </div>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.95rem] font-medium">{o.label}</span>
                <span className="block text-sm font-semibold tabular-nums text-gold">{formatBRL(o.price)}</span>
              </span>
              {qty > 0 ? (
                <span className="inline-flex shrink-0 items-center rounded-full bg-white/8 ring-1 ring-white/10">
                  <button
                    type="button"
                    onClick={() => onChange(o.key, qty - 1)}
                    className="grid size-10 place-items-center rounded-full"
                    aria-label={`Tirar uma ${o.label}`}
                  >
                    <Minus className="size-4" aria-hidden />
                  </button>
                  <span className="min-w-6 text-center font-semibold tabular-nums" aria-live="polite">
                    {qty}
                  </span>
                  <button
                    type="button"
                    onClick={() => onChange(o.key, qty + 1)}
                    className="grid size-10 place-items-center rounded-full"
                    aria-label={`Mais uma ${o.label}`}
                  >
                    <Plus className="size-4" aria-hidden />
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onChange(o.key, 1)}
                  // Ação secundária: contorno calmo, para o vermelho cheio ficar só no "Adicionar ao pedido".
                  className="inline-flex h-10 shrink-0 items-center gap-1 rounded-full bg-white/6 px-4 text-sm font-bold text-white ring-1 ring-white/20 transition-colors duration-150 hover:bg-white/12 hover:ring-white/35"
                  aria-label={`Incluir ${o.label}`}
                >
                  <Plus className="size-4 text-brand-500" aria-hidden /> Incluir
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
