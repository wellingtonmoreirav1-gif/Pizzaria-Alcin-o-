'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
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

/** Chave do tamanho: o código (P, M, G…) ou, sem código, o nome da variante. */
const sizeKey = (v: CatalogVariant) => v.sizeCode ?? v.name;
/** "Ingredientes principais: molho, …" → "Molho, …" (mais curto para ler). */
const describe = (p: CatalogProduct) => {
  const text = (p.shortDescription ?? '').replace(/^ingredientes principais:\s*/i, '');
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : null;
};

/**
 * Pedido passo a passo, pensado para quem não tem costume com celular:
 * 1) tamanho (do maior para o menor) e 2) sabor — só nome, do que é feito e preço. Os sabores
 * de todos os tipos do grupo aparecem juntos, separados por tipo. O tipo só é perguntado antes
 * quando o grupo mistura itens com e sem tamanho (pratos da casa e lasanhas). Passos que não
 * se aplicam são pulados.
 * O passo fica no endereço (?tipo=…&tamanho=…), então o "voltar" do celular funciona.
 */
export function EasyOrder({ catalog, group }: { catalog: Catalog; group: MenuGroup }) {
  const params = useSearchParams();
  const router = useRouter();
  const now = useNow(catalog.fetchedAt);
  const dialog = useProductDialog();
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

  const hasSizes = (categoryId: string) => new Set(productsOf(categoryId).flatMap((p) => p.variants.map(sizeKey))).size > 1;
  // Tipo escolhido (?tipo=…, ex.: vindo de um cartão da página inicial) ou o único do grupo.
  const chosen = categories.find((c) => c.slug === params.get('tipo')) ?? (categories.length === 1 ? categories[0] : undefined);
  // Sem tipo escolhido: se TODOS os tipos têm tamanhos (pizzas), pergunta o tamanho primeiro e
  // mostra todos os sabores desse tamanho; se NENHUM tem (lanches, petiscos), mostra tudo direto.
  // Só quando o grupo mistura os dois (pratos da casa + lasanhas) pergunta o tipo antes.
  const mixed = !chosen && categories.some((c) => hasSizes(c.id)) && !categories.every((c) => hasSizes(c.id));
  const shown = chosen ? [chosen] : mixed ? [] : categories;
  const products = shown.flatMap((c) => productsOf(c.id));
  // Tamanhos do que está na tela, do maior para o menor (F, GG, G, M, P).
  const sizes = new Map<string, CatalogVariant>();
  for (const p of products) for (const v of p.variants) if (!sizes.has(sizeKey(v))) sizes.set(sizeKey(v), v);
  const sizeList = [...sizes.values()].sort((a, b) => b.sortOrder - a.sortOrder);
  const skipSize = sizeList.length <= 1;
  const size = skipSize ? null : (sizeList.find((v) => sizeKey(v) === params.get('tamanho')) ?? null);

  const step = shown.length === 0 ? 'tipo' : !skipSize && !size ? 'tamanho' : 'sabor';
  // O grupo mistura itens com e sem tamanho: o passo "tipo" existe (mesmo que já venha escolhido).
  const groupMixed = categories.some((c) => hasSizes(c.id)) && !categories.every((c) => hasSizes(c.id));
  const sizeStep = shown.length > 0 ? !skipSize : categories.some((c) => hasSizes(c.id));
  const steps = [groupMixed && 'tipo', sizeStep && 'tamanho', 'sabor'].filter(Boolean) as string[];
  const stepNumber = steps.indexOf(step) + 1;
  const back = step === 'sabor' && !skipSize ? () => go({ tamanho: null }) : step !== 'tipo' && groupMixed ? () => go({ tipo: null, tamanho: null }) : null;
  const heading = chosen?.name ?? group.title;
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

      {step === 'tamanho' ? (
        <Step title="Qual tamanho?" hint={heading}>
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

      {step === 'sabor' ? (
        <Step title={group.key === 'pizzas' ? 'Qual sabor?' : 'O que vai ser?'} hint={[heading, size?.name].filter(Boolean).join(' · ')}>
          {shown.map((c) => {
            // Com vários tipos juntos, cada tipo mostra só o que tem o tamanho escolhido; com um tipo só,
            // tudo aparece (o que não tem o tamanho fica como "Indisponível", como antes).
            const list = productsOf(c.id).filter((p) => shown.length === 1 || !size || !hasSizes(c.id) || p.variants.some((v) => sizeKey(v) === sizeKey(size)));
            if (list.length === 0) return null;
            return (
              <li key={c.id} className="space-y-3">
                {shown.length > 1 ? <h3 className="pt-3 text-xl font-semibold text-gold">{c.name}</h3> : null}
                <ul className="space-y-3">
                  {list.map((p) => {
                    const variant = size && hasSizes(c.id) ? (p.variants.find((v) => sizeKey(v) === sizeKey(size)) ?? null) : (p.variants[0] ?? null);
                    const price = size && hasSizes(c.id) && !variant ? null : priceOf(p, variant);
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          disabled={price == null}
                          onClick={() => setPicked({ product: p, variant })}
                          className="flex w-full items-center gap-4 rounded-2xl bg-surface px-5 py-4 text-left ring-1 ring-line transition-colors hover:ring-gold disabled:opacity-55"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block font-display text-2xl font-semibold leading-tight">{p.name}</span>
                            {describe(p) ? <span className="mt-1 block text-base text-muted">{describe(p)}</span> : null}
                          </span>
                          <span className="shrink-0 text-right">
                            {price != null ? (
                              <span className="block text-lg font-bold tabular-nums text-gold">{formatBRL(price)}</span>
                            ) : (
                              <span className="block text-sm text-muted">{isProductOrderable(p, now) ? 'Indisponível' : 'Preço a definir'}</span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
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
          onAdd={(qty, half) => {
            if (dialog.addDirect(picked.product, picked.variant?.id ?? null, qty, { half })) setPicked(null);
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
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-20 w-full items-center gap-4 rounded-2xl bg-surface px-5 py-4 text-left ring-1 ring-line transition-colors hover:ring-gold"
      >
        <span className="min-w-0 flex-1">
          <span className="block font-display text-2xl font-semibold leading-tight sm:text-3xl">{title}</span>
          <span className="mt-1 block text-base text-muted">{subtitle}</span>
        </span>
        <ChevronRight className="size-7 shrink-0 text-gold" aria-hidden />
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
  onAdd: (quantity: number, half: CatalogProduct | null) => void;
  onCustomize: (half: CatalogProduct | null) => void;
}) {
  const [qty, setQty] = useState(1);
  const [halfId, setHalfId] = useState<string | null>(null);
  const half = pizzas.find((p) => p.id === halfId) ?? null;
  const unitPrice = priceFor(half);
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
    <Dialog
      open
      onClose={onClose}
      title={product.name}
      description={variant && product.variants.length > 1 ? variant.name : product.categoryName}
      side="bottom"
    >
      <div className="space-y-5 pb-2">
        {description ? <p className="text-lg text-muted">{description}</p> : null}
        <HalfPicker product={product} variant={variant} pizzas={pizzas} value={halfId} onChange={setHalfId} now={now} />
        <div className="flex items-center justify-between gap-4">
          <QuantityStepper value={qty} onChange={setQty} max={product.maxQuantity} />
          {unitPrice != null ? <p className="text-2xl font-bold tabular-nums text-gold">{formatBRL((unitPrice * qty) as Cents)}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => onAdd(qty, half)}
          className="flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-brand-600 text-xl font-bold text-white shadow-[var(--shadow-float)] hover:bg-brand-700"
          data-testid="easy-add"
        >
          <ShoppingBag className="size-6" aria-hidden /> Adicionar ao pedido
        </button>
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
