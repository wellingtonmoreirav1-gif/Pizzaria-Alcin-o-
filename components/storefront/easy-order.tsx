'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import type { Catalog, CatalogProduct, CatalogVariant } from '@/types/catalog';
import type { MenuGroup } from '@/lib/catalog/groups';
import { formatBRL, type Cents } from '@/lib/money';
import { isProductOrderable, otherFlavorFields, priceLine } from '@/lib/pricing';
import { useNow } from '@/lib/use-now';
import Image from 'next/image';
import { Dialog } from '@/components/ui/dialog';
import { HalfPicker } from './half-picker';
import { OrderFooter } from './order-footer';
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
  const priceOf = (p: CatalogProduct, v: CatalogVariant | null, flavors: CatalogProduct[] = []): Cents | null => {
    if (!isProductOrderable(p, now) || (v && !v.isAvailable)) return null;
    const selection = {
      productId: p.id,
      variantId: v?.id ?? p.variants[0]?.id ?? null,
      options: {},
      quantity: 1,
      ...otherFlavorFields(flavors.map((f) => f.id)),
    };
    const r = priceLine(p, selection, { now, openShifts: null }, flavors[0], flavors[1]);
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
                  data-picked={picked?.product.id === p.id || undefined}
                  onClick={() => setPicked({ product: p, variant })}
                  className={cn(CTA_CARD, 'disabled:bg-white/5 disabled:text-white/60 disabled:shadow-none disabled:ring-white/10')}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-2xl font-bold leading-tight">{p.name}</span>
                    {describe(p) ? <span className="mt-1 block text-base font-medium text-white/85">{describe(p)}</span> : null}
                    {price != null ? (
                      <span className="mt-2 block text-lg font-extrabold tabular-nums text-gold group-active:text-white group-data-picked:text-white">
                        {formatBRL(price)}
                      </span>
                    ) : (
                      <span className="mt-2 block text-sm">{isProductOrderable(p, now) ? 'Indisponível' : 'Preço a definir'}</span>
                    )}
                  </span>
                  {price != null ? (
                    <span className={CTA_ARROW}>
                      <ChevronRight className="size-6" aria-hidden />
                    </span>
                  ) : null}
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
          priceFor={(flavors) => priceOf(picked.product, picked.variant, flavors)}
          description={describe(picked.product)}
          pizzas={pizzas}
          now={now}
          onClose={() => setPicked(null)}
          onAdd={(qty, flavors, drinks) => {
            const name = dialog.addDirect(picked.product, picked.variant?.id ?? null, qty, { flavors, silent: true });
            if (!name) return;
            for (const d of drinks) dialog.addDirect(d.option.product, d.option.variantId, d.quantity, { silent: true });
            const count = drinks.reduce((n, d) => n + d.quantity, 0);
            toast(`Adicionado ao carrinho: ${name}${count ? ` + ${count} ${count === 1 ? 'bebida' : 'bebidas'}` : ''}`);
            setPicked(null);
          }}
          onCustomize={(flavors) => {
            const { product, variant } = picked;
            setPicked(null);
            dialog.open(
              product,
              catalog.fetchedAt,
              null,
              variant?.id ?? null,
              flavors.map((f) => f.id),
            );
          }}
        />
      ) : null}
    </div>
  );
}

/**
 * Cada escolha do passo a passo tem cara de botão de ação (pedido do dono): fundo vinho com
 * seta vermelha. O vermelho cheio fica para a opção tocada e para o "Adicionar ao pedido",
 * assim o próximo passo nunca disputa atenção com o resto.
 */
const CTA_CARD =
  'group flex w-full items-center gap-4 rounded-2xl bg-barbecue px-5 py-4 text-left text-white ring-1 ring-brand-600/35 shadow-[0_16px_34px_-22px_rgb(0_0_0/0.9)] transition-[transform,background-color,box-shadow] duration-200 ease-[var(--ease-out-soft)] hover:ring-brand-500/70 active:scale-[0.99] active:bg-brand-600 data-picked:bg-brand-600 data-picked:ring-brand-500';
/** Seta vermelha das escolhas; na opção tocada vira branca sobre o vermelho. */
const CTA_ARROW =
  'grid size-11 shrink-0 place-items-center rounded-full bg-brand-600 text-white shadow-[0_8px_18px_-8px_rgb(216_48_48/0.9)] transition-transform duration-200 ease-[var(--ease-out-soft)] group-hover:translate-x-0.5 group-active:bg-white/20 group-data-picked:bg-white/20';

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
          <span className="mt-1 block text-base font-medium text-white/85">{subtitle}</span>
        </span>
        <span className={CTA_ARROW}>
          <ChevronRight className="size-6" aria-hidden />
        </span>
      </button>
    </li>
  );
}

/**
 * Confirmação simples: foto, quantidade e "Adicionar ao pedido" (mesmo botão da janela do produto). Na pizza G, GG ou F dá para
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
  /** Preço com os outros sabores escolhidos (pizza de 2 ou 3 sabores). */
  priceFor: (flavors: CatalogProduct[]) => Cents | null;
  description: string | null;
  pizzas: CatalogProduct[];
  now: Date;
  onClose: () => void;
  onAdd: (quantity: number, flavors: CatalogProduct[], drinks: { option: DrinkOption; quantity: number }[]) => void;
  onCustomize: (flavors: CatalogProduct[]) => void;
}) {
  const [qty, setQty] = useState(1);
  const [flavorIds, setFlavorIds] = useState<string[]>([]);
  const flavors = flavorIds.map((id) => pizzas.find((p) => p.id === id)).filter((p): p is CatalogProduct => Boolean(p));
  const unitPrice = priceFor(flavors);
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
        <OrderFooter
          quantity={qty}
          onQuantity={setQty}
          max={product.maxQuantity}
          total={total}
          onSubmit={() => onAdd(qty, flavors, drinkSel.chosen(drinks))}
          testId="easy-add"
        />
      }
    >
      <div className="space-y-5">
        {/* Foto pequena do produto, como na janela do cardápio: o cliente confere o que escolheu. */}
        {product.imageUrl || description ? (
          <div className="flex items-center gap-4">
            {product.imageUrl ? (
              <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-ink-900 ring-1 ring-white/10">
                <Image src={product.imageUrl} alt="" fill sizes="80px" unoptimized={product.imageUrl.endsWith('.svg')} className="object-cover" />
              </div>
            ) : null}
            {description ? <p className="min-w-0 text-lg text-white/80">{description}</p> : null}
          </div>
        ) : null}
        <HalfPicker product={product} variant={variant} pizzas={pizzas} value={flavorIds} onChange={setFlavorIds} now={now} />
        <DrinkPicker options={drinks} picked={drinkSel.picked} onChange={drinkSel.set} />
        <button
          type="button"
          onClick={() => onCustomize(flavors)}
          className="min-h-11 w-full text-center text-base font-semibold text-gold underline underline-offset-4"
        >
          {extrasLabel}
        </button>
      </div>
    </Dialog>
  );
}
