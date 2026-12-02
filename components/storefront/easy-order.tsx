'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, ShoppingBag } from 'lucide-react';
import type { Catalog, CatalogProduct, CatalogVariant } from '@/types/catalog';
import type { MenuGroup } from '@/lib/catalog/groups';
import { formatBRL, type Cents } from '@/lib/money';
import { isProductOrderable, priceLine } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import { Dialog } from '@/components/ui/dialog';
import { HalfPicker } from './half-picker';
import { QuantityStepper } from '@/components/ui/quantity';
import { useProductDialog } from './product-dialog';
import { DrinkPicker, drinkOptions, useDrinkSelection, type DrinkOption } from './drink-picker';
import { useToast } from '@/components/ui/toast';
import { cn } from '@/lib/utils';

/** Chave do tamanho: o código (P, M, G…) ou, sem código, o nome da variante. */
const sizeKey = (v: CatalogVariant) => v.sizeCode ?? v.name;
/** "Ingredientes principais: molho, …" → "Molho, …" (mais curto para ler). */
const describe = (p: CatalogProduct) => {
  const text = (p.shortDescription ?? '').replace(/^ingredientes principais:\s*/i, '');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : null;
};

/**
 * Pedido passo a passo, pensado para quem não tem costume com celular:
 * 1) tipo (ex.: tradicionais, especiais…), 2) tamanho (do maior para o menor),
 * 3) sabor — só nome, do que é feito e preço. Passos que não se aplicam são pulados.
 * O passo fica no endereço (?tipo=…&tamanho=…), então o "voltar" do celular funciona.
 */
export function EasyOrder({ catalog, group }: { catalog: Catalog; group: MenuGroup }) {
  const params = useSearchParams();
  const router = useRouter();
  const now = useNow(catalog.fetchedAt);
  const dialog = useProductDialog();
  const toast = useToast();
  const [picked, setPicked] = useState<{ product: CatalogProduct; variant: CatalogVariant | null } | null>(null);

  const categories = catalog.categories.filter((c) => group.slugs.includes(c.slug) && catalog.products.some((p) => p.categoryId === c.id));
  const productsOf = (categoryId: string) => catalog.products.filter((p) => p.categoryId === categoryId).sort((a, b) => a.sortOrder - b.sortOrder);
  const priceOf = (p: CatalogProduct, v: CatalogVariant | null, half: CatalogProduct | null = null): Cents | null => {
    if (!isProductOrderable(p, now) || (v && !v.isAvailable)) return null;
    const selection = { productId: p.id, variantId: v?.id ?? p.variants[0]?.id ?? null, options: {}, quantity: 1, halfProductId: half?.id ?? null };
    const r = priceLine(p, selection, { now, openShifts: null }, half ?? undefined);
    return r.ok ? r.line.unitPrice : null;
  };
  const pizzas = catalog.products.filter((p) => p.kind === 'pizza');
  const minPrice = (list: (Cents | null)[]) => {
    const valid = list.filter((x): x is Cents => x != null);
    return valid.length ? (Math.min(...valid) as Cents) : null;
  };

  const go = (next: Record<string, string | null>) => {
    const q = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null) q.delete(k);
      else q.set(k, v);
    }
    router.push(`${group.path}${q.size ? `?${q}` : ''}`);
  };

  const skipType = categories.length === 1;
  const category = skipType ? categories[0] : categories.find((c) => c.slug === params.get('tipo'));
  const products = category ? productsOf(category.id) : [];
  // Tamanhos do tipo escolhido, do maior para o menor (F, GG, G, M, P).
  const sizes = new Map<string, CatalogVariant>();
  for (const p of products) for (const v of p.variants) if (!sizes.has(sizeKey(v))) sizes.set(sizeKey(v), v);
  const sizeList = [...sizes.values()].sort((a, b) => b.sortOrder - a.sortOrder);
  const skipSize = sizeList.length <= 1;
  const size = skipSize ? null : (sizeList.find((v) => sizeKey(v) === params.get('tamanho')) ?? null);

  const step = !category ? 'tipo' : !skipSize && !size ? 'tamanho' : 'sabor';
  // Antes de escolher o tipo, conta o passo do tamanho se algum tipo do grupo tiver tamanhos.
  const hasSizes = (categoryId: string) => new Set(productsOf(categoryId).flatMap((p) => p.variants.map(sizeKey))).size > 1;
  const sizeStep = category ? !skipSize : categories.some((c) => hasSizes(c.id));
  const steps = [!skipType && 'tipo', sizeStep && 'tamanho', 'sabor'].filter(Boolean) as string[];
  const stepNumber = steps.indexOf(step) + 1;
  const back =
    step === 'sabor' && !skipSize
      ? () => go({ tamanho: null })
      : step === 'sabor' && !skipType
        ? () => go({ tipo: null })
        : step === 'tamanho' && !skipType
          ? () => go({ tipo: null, tamanho: null })
          : null;
  const [one, many] = group.key === 'pizzas' ? ['sabor', 'sabores'] : ['item', 'itens'];

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-6 sm:px-6" data-testid="easy-order">
      <div className="flex items-center justify-between gap-3">
        {back ? (
          <button type="button" onClick={back} className="inline-flex h-12 items-center gap-2 rounded-full bg-mist px-5 text-base font-semibold hover:bg-line">
            <ArrowLeft className="size-5" aria-hidden /> Voltar
          </button>
        ) : (
          <span />
        )}
        {steps.length > 1 ? (
          <p className="text-sm font-semibold text-muted" aria-live="polite">
            Passo {stepNumber} de {steps.length}
          </p>
        ) : null}
      </div>

      {step === 'tipo' ? (
        <Step title="Qual tipo você quer?">
          {categories.map((c) => {
            const list = productsOf(c.id);
            const from = minPrice(list.flatMap((p) => (p.variants.length ? p.variants.map((v) => priceOf(p, v)) : [priceOf(p, null)])));
            return (
              <BigChoice
                key={c.id}
                title={c.name}
                subtitle={`${list.length} ${list.length === 1 ? one : many}${from ? ` · a partir de ${formatBRL(from)}` : ''}`}
                onClick={() => go({ tipo: c.slug, tamanho: null })}
              />
            );
          })}
        </Step>
      ) : null}

      {step === 'tamanho' && category ? (
        <Step title="Qual tamanho?" hint={category.name}>
          {sizeList.map((v) => {
            const price = minPrice(products.map((p) => priceOf(p, p.variants.find((x) => sizeKey(x) === sizeKey(v)) ?? null)));
            const allSame =
              new Set(products.map((p) => priceOf(p, p.variants.find((x) => sizeKey(x) === sizeKey(v)) ?? null)).filter((x) => x != null)).size <= 1;
            return (
              <BigChoice
                key={sizeKey(v)}
                title={v.name}
                subtitle={price != null ? `${allSame ? '' : 'a partir de '}${formatBRL(price)}` : 'Indisponível agora'}
                onClick={() => go({ tamanho: sizeKey(v) })}
              />
            );
          })}
        </Step>
      ) : null}

      {step === 'sabor' && category ? (
        <Step title={group.key === 'pizzas' ? 'Qual sabor?' : 'O que vai ser?'} hint={[category.name, size?.name].filter(Boolean).join(' · ')}>
          {products.map((p) => {
            const variant = size ? (p.variants.find((v) => sizeKey(v) === sizeKey(size)) ?? null) : (p.variants[0] ?? null);
            const price = size && !variant ? null : priceOf(p, variant);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={price == null}
                  onClick={() => setPicked({ product: p, variant })}
                  className={cn(CTA_CARD, 'disabled:bg-none disabled:bg-white/5 disabled:text-white/60 disabled:shadow-none disabled:ring-white/10')}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-2xl font-bold leading-tight">{p.name}</span>
                    {describe(p) ? <span className="mt-1 block text-base font-medium text-white">{describe(p)}</span> : null}
                  </span>
                  <span className="shrink-0 text-right">
                    {price != null ? (
                      <span className="block rounded-full bg-black/25 px-3 py-1.5 text-lg font-extrabold tabular-nums text-white">{formatBRL(price)}</span>
                    ) : (
                      <span className="block text-sm">{isProductOrderable(p, now) ? 'Indisponível' : 'Preço a definir'}</span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </Step>
      ) : null}

      {picked ? (
        <AddSheet
          product={picked.product}
          variant={picked.variant}
          priceFor={(half) => priceOf(picked.product, picked.variant, half)}
          description={describe(picked.product)}
          pizzas={pizzas}
          now={now}
          onClose={() => setPicked(null)}
          onAdd={(qty, half, drinks) => {
            const name = dialog.addDirect(picked.product, picked.variant?.id ?? null, qty, { half, silent: true });
            if (!name) return;
            for (const d of drinks) dialog.addDirect(d.option.product, d.option.variantId, d.quantity, { silent: true });
            const count = drinks.reduce((n, d) => n + d.quantity, 0);
            toast(`Adicionado ao carrinho: ${name}${count ? ` + ${count} ${count === 1 ? 'bebida' : 'bebidas'}` : ''}`);
            setPicked(null);
          }}
          onCustomize={(half) => {
            const { product, variant } = picked;
            setPicked(null);
            dialog.open(product, catalog.fetchedAt, null, variant?.id ?? null, half?.id ?? null);
          }}
        />
      ) : null}
    </div>
  );
}

/** Cada escolha do passo a passo é um botão de ação (vermelho da marca), como pediu o dono. */
const CTA_CARD =
  'group flex w-full items-center gap-4 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 px-5 py-4 text-left text-white ring-1 ring-brand-500/40 shadow-[0_16px_34px_-18px_rgb(216_48_48/0.95)] transition-[transform,box-shadow] duration-200 ease-[var(--ease-out-soft)] hover:shadow-[0_20px_40px_-16px_rgb(216_48_48/1)] active:scale-[0.99]';

function Step({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      {hint ? <p className="text-base font-semibold text-gold">{hint}</p> : null}
      <h2 className="font-display text-3xl font-bold sm:text-4xl">{title}</h2>
      <ul className="mt-5 space-y-3">{children}</ul>
    </section>
  );
}

function BigChoice({ title, subtitle, onClick }: { title: string; subtitle: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className={cn(CTA_CARD, 'min-h-20')}>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-2xl font-bold leading-tight sm:text-3xl">{title}</span>
          <span className="mt-1 block text-base font-medium text-white">{subtitle}</span>
        </span>
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/15 transition-transform duration-200 ease-[var(--ease-out-soft)] group-hover:translate-x-0.5">
          <ChevronRight className="size-6" aria-hidden />
        </span>
      </button>
    </li>
  );
}

/**
 * Confirmação simples: quantidade e "Adicionar ao pedido". Na pizza G, GG ou F dá para
 * escolher 2 sabores (metade/metade). Borda, molho e observação ficam num link.
 */
function AddSheet({
  product,
  variant,
  priceFor,
  description,
  pizzas,
  now,
  onClose,
  onAdd,
  onCustomize,
}: {
  product: CatalogProduct;
  variant: CatalogVariant | null;
  priceFor: (half: CatalogProduct | null) => Cents | null;
  description: string | null;
  pizzas: CatalogProduct[];
  now: Date;
  onClose: () => void;
  onAdd: (quantity: number, half: CatalogProduct | null, drinks: { option: DrinkOption; quantity: number }[]) => void;
  onCustomize: (half: CatalogProduct | null) => void;
}) {
  const [qty, setQty] = useState(1);
  const [halfId, setHalfId] = useState<string | null>(null);
  const half = pizzas.find((p) => p.id === halfId) ?? null;
  const unitPrice = priceFor(half);
  const dialog = useProductDialog();
  const drinks = useMemo(() => drinkOptions(dialog.drinks, now), [dialog.drinks, now]);
  const drinkSel = useDrinkSelection();
  const total = unitPrice != null ? ((unitPrice * qty + drinkSel.total(drinks)) as Cents) : null;
  // "Quero borda, molho ou observação" só com o que este produto tem (lanche não tem borda).
  const available = product.groups.filter((g) => g.values.some((v) => v.isAvailable));
  const extras = [
    available.some((g) => g.kind === 'crust') && 'borda',
    available.some((g) => g.kind !== 'crust' && /molho/i.test(g.name)) && 'molho',
    available.some((g) => g.kind !== 'crust' && !/molho/i.test(g.name)) && 'adicionais',
    'observação',
  ].filter((x): x is string => Boolean(x));
  const extrasLabel = `Quero ${extras.length > 1 ? `${extras.slice(0, -1).join(', ')} ou ${extras.at(-1)}` : 'escrever uma observação'}`;
  return (
    // No meio da tela (não sobe até o topo nem fica escondida embaixo); o botão de adicionar
    // fica sempre visível no rodapé da janela, com o total já somando as bebidas.
    <Dialog
      open
      onClose={onClose}
      title={product.name}
      description={variant && product.variants.length > 1 ? variant.name : product.categoryName}
      side="center"
      className="ring-1 ring-white/8"
      footer={
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-4">
            <QuantityStepper value={qty} onChange={setQty} max={product.maxQuantity} />
            {total != null ? <p className="text-2xl font-extrabold tabular-nums text-gold">{formatBRL(total)}</p> : null}
          </div>
          <button
            type="button"
            onClick={() => onAdd(qty, half, drinkSel.chosen(drinks))}
            className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-brand-600 text-xl font-bold text-white shadow-[0_16px_34px_-14px_rgb(216_48_48/0.95)] transition-colors duration-150 hover:bg-brand-700"
            data-testid="easy-add"
          >
            <ShoppingBag className="size-6" aria-hidden /> Adicionar ao pedido
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {description ? <p className="text-lg text-white/80">{description}</p> : null}
        <HalfPicker product={product} variant={variant} pizzas={pizzas} value={halfId} onChange={setHalfId} now={now} />
        <DrinkPicker options={drinks} picked={drinkSel.picked} onChange={drinkSel.set} />
        <button
          type="button"
          onClick={() => onCustomize(half)}
          className="min-h-11 w-full text-center text-base font-semibold text-gold underline underline-offset-4"
        >
          {extrasLabel}
        </button>
      </div>
    </Dialog>
  );
}
