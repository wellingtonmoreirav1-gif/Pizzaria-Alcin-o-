'use client';

import { useMemo, useState } from 'react';
import { Check, Clock, ShoppingBag } from 'lucide-react';
import type { CatalogOptionGroup, CatalogOptionValue, CatalogProduct, CatalogVariant, LineSelection } from '@/types/catalog';
import { canBeHalved, flavorLimitsFor, flavorPriceFor, isOptionOfferedFor, optionPriceFor, isProductOrderable, priceLine, startingPrice } from '@/lib/pricing';
import { findBestPromotion } from '@/lib/pricing/promotions';
import { formatBRL, type Cents } from '@/lib/money';
import { DRINK_CATEGORY } from '@/lib/catalog/groups';
import { cn } from '@/lib/utils';
import { useNow } from '@/lib/use-now';
import { Button } from '@/components/ui/button';
import { Badge, Notice } from '@/components/ui/feedback';
import { QuantityStepper } from '@/components/ui/quantity';
import { ProductImage } from '@/components/ui/product-image';
import { useToast } from '@/components/ui/toast';
import { useCart, type CartLine } from '@/components/cart/cart-context';
import { PizzaVisual } from './pizza-visual';
import { HalfPicker } from './half-picker';
import { useProductDialog } from './product-dialog-context';
import { DrinkPicker, drinkOptions, useDrinkSelection } from './drink-picker';

const SHIFT_NOTE = { lunch: 'Servido no horário do almoço', dinner: 'Servido no horário da noite' } as const;

/** Pré-seleciona o tamanho só quando existe uma única opção; senão o cliente escolhe. */
function defaultVariant(product: CatalogProduct): CatalogVariant | null {
  const available = product.variants.filter((v) => v.isAvailable);
  return product.variants.length === 1 ? (available[0] ?? null) : null;
}

/** Faixa de preço de uma opção entre os tamanhos (ex.: borda "+ R$ 4,00 a R$ 10,00"). */
function optionPriceRange(value: CatalogOptionValue, variants: CatalogVariant[]): string | null {
  const prices = variants.map((v) => optionPriceFor(value, v)).filter((p) => p > 0);
  if (prices.length === 0) return value.price > 0 ? `+ ${formatBRL(value.price)}` : null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? `+ ${formatBRL(min)}` : `+ ${formatBRL(min)} a ${formatBRL(max)}`;
}

/** Remove escolhas que deixam de valer quando o tamanho muda. */
function pruneForVariant(product: CatalogProduct, options: Record<string, string[]>, variant: CatalogVariant | null) {
  const next: Record<string, string[]> = {};
  for (const group of product.groups) {
    let ids = (options[group.id] ?? []).filter((id) => {
      const value = group.values.find((v) => v.id === id);
      return value?.isAvailable && isOptionOfferedFor(value, variant);
    });
    if (group.kind === 'flavor') ids = ids.slice(0, flavorLimitsFor(group, variant).max);
    if (ids.length) next[group.id] = ids;
  }
  return next;
}

export function ProductCustomizer({
  product,
  fetchedAt,
  editLine,
  initialVariantId,
  initialHalfProductId,
  onDone,
  layout = 'dialog',
}: {
  product: CatalogProduct;
  fetchedAt: string;
  editLine?: CartLine | null;
  initialVariantId?: string | null;
  initialHalfProductId?: string | null;
  onDone?: () => void;
  layout?: 'dialog' | 'page';
}) {
  const now = useNow(fetchedAt);
  const cart = useCart();
  const toast = useToast();
  const dialog = useProductDialog();
  // Bebidas oferecidas aqui mesmo (pedido do dono): só ao montar um item novo que não é bebida.
  const offerDrinks = !editLine && product.categorySlug !== DRINK_CATEGORY;
  const drinkList = useMemo(() => (offerDrinks ? drinkOptions(dialog.drinks, now) : []), [offerDrinks, dialog.drinks, now]);
  const drinkSel = useDrinkSelection();
  const drinksTotal = drinkSel.total(drinkList);
  const [variantId, setVariantId] = useState<string | null>(editLine?.variantId ?? initialVariantId ?? defaultVariant(product)?.id ?? null);
  const [options, setOptions] = useState<Record<string, string[]>>(editLine?.options ?? {});
  const [quantity, setQuantity] = useState(editLine?.quantity ?? 1);
  const [notes, setNotes] = useState(editLine?.notes ?? '');
  const [touched, setTouched] = useState(false);
  const [halfId, setHalfId] = useState<string | null>(editLine?.halfProductId ?? initialHalfProductId ?? null);
  const half = dialog.pizzas.find((p) => p.id === halfId) ?? null;

  const variant = product.variants.find((v) => v.id === variantId) ?? null;
  // Tamanhos do maior para o menor (F, GG, G, M, P), igual ao pedido passo a passo.
  const sizeOrder = product.variants.some((v) => v.sizeCode) ? [...product.variants].sort((a, b) => b.sortOrder - a.sortOrder) : product.variants;
  const orderable = isProductOrderable(product, now);
  const selection: LineSelection = { productId: product.id, variantId, options, quantity, notes: notes.trim() || undefined, halfProductId: halfId };
  const result = useMemo(
    () => priceLine(product, selection, { now, openShifts: null }, half ?? undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [product, variantId, options, quantity, notes, now, half],
  );

  const groups = [...product.groups].sort((a, b) => a.sortOrder - b.sortOrder);
  const flavorGroup = groups.find((g) => g.kind === 'flavor');
  const chosenFlavorNames = flavorGroup
    ? (options[flavorGroup.id] ?? []).map((id) => flavorGroup.values.find((v) => v.id === id)?.name ?? '').filter(Boolean)
    : [];
  const crustGroup = groups.find((g) => g.kind === 'crust');

  function selectVariant(id: string) {
    const next = product.variants.find((v) => v.id === id) ?? null;
    setVariantId(id);
    setOptions((o) => pruneForVariant(product, o, next));
    // A outra metade só vale em G, GG e F, e se o outro sabor tiver o mesmo tamanho.
    if (!canBeHalved(product, next) || !half?.variants.some((v) => v.sizeCode === next?.sizeCode && v.isAvailable)) setHalfId(null);
  }

  function toggle(group: CatalogOptionGroup, valueId: string) {
    setOptions((current) => {
      const chosen = current[group.id] ?? [];
      const single = group.kind === 'crust' || (group.kind !== 'flavor' && group.maxSelect === 1);
      let next: string[];
      if (chosen.includes(valueId)) next = chosen.filter((id) => id !== valueId);
      else if (single) next = [valueId];
      else {
        const max = group.kind === 'flavor' ? flavorLimitsFor(group, variant).max : group.maxSelect;
        if (chosen.length >= max) return current;
        next = [...chosen, valueId];
      }
      return { ...current, [group.id]: next };
    });
  }

  function submit() {
    setTouched(true);
    if (!result.ok) return;
    const line = result.line;
    const payload = {
      ...selection,
      notes: selection.notes ?? null,
      slug: product.slug,
      name: line.productName,
      variantName: line.variantName,
      summary: line.summary,
      imageUrl: product.imageUrl,
      unitPrice: line.unitPrice,
      unitRegular: line.unitRegular,
      maxQuantity: product.maxQuantity,
    } as Omit<CartLine, 'lineId'>;
    if (editLine) {
      cart.replace(editLine.lineId, payload);
      toast('Item atualizado no carrinho');
    } else {
      cart.add(payload);
      const chosenDrinks = drinkSel.chosen(drinkList);
      for (const { option, quantity: q } of chosenDrinks) dialog.addDirect(option.product, option.variantId, q, { silent: true });
      const drinkCount = chosenDrinks.reduce((n, d) => n + d.quantity, 0);
      toast(`Adicionado ao carrinho: ${line.productName}${drinkCount ? ` + ${drinkCount} ${drinkCount === 1 ? 'bebida' : 'bebidas'}` : ''}`);
    }
    onDone?.();
  }

  /** "até 2 sabores" (metade/metade em G, GG e F) ou o limite do grupo de sabores do produto. */
  const pizzaFlavorsNote = (v: CatalogVariant) => {
    if (product.kind !== 'pizza') return null;
    const max = flavorGroup ? v.maxFlavors : canBeHalved(product, v) ? 2 : 1;
    return `até ${max} ${max > 1 ? 'sabores' : 'sabor'}`;
  };

  const variantPriceLabel = (v: CatalogVariant) => {
    // Item sem valor cadastrado (ex.: bebida nova): nunca mostrar "R$ 0,00".
    if (!product.priceConfirmed && v.price === 0) return 'a definir';
    if (product.kind === 'pizza' && v.flavorPriceRule !== 'fixed' && flavorGroup) {
      const prices = flavorGroup.values.filter((f) => f.isAvailable && isOptionOfferedFor(f, v)).map((f) => flavorPriceFor(f, v));
      return prices.length ? `a partir de ${formatBRL(Math.min(...prices))}` : '';
    }
    const promo = findBestPromotion(product, v.id, v.price, now);
    return promo ? (
      <>
        <s className="mr-1 text-muted">{formatBRL(v.price)}</s>
        <span className="font-semibold text-danger">{formatBRL(promo.promoPrice)}</span>
      </>
    ) : (
      formatBRL(v.price)
    );
  };

  const footer = (
    // Com letra grande o botão desce para a linha de baixo em vez de sair da tela.
    <div className="flex flex-wrap items-center gap-3">
      <QuantityStepper value={quantity} onChange={setQuantity} max={product.maxQuantity} />
      <Button
        size="lg"
        className="h-auto min-h-14 min-w-[12rem] flex-1 whitespace-normal rounded-full py-2 pl-6 pr-5 shadow-[0_14px_30px_-12px_rgb(216_48_48/0.95)]"
        onClick={submit}
        disabled={!orderable}
        data-testid="add-to-cart"
      >
        <ShoppingBag className="size-5" aria-hidden />
        {!orderable ? (
          'Indisponível'
        ) : editLine ? (
          'Salvar alterações'
        ) : (
          <span>
            Adicionar<span className="hidden min-[480px]:inline"> ao carrinho</span>
          </span>
        )}
        {result.ok ? (
          <span className="ml-auto flex items-center gap-3 tabular-nums">
            <span className="h-6 w-px bg-white/35" aria-hidden />
            {formatBRL((result.line.lineTotal + drinksTotal) as Cents)}
          </span>
        ) : null}
      </Button>
    </div>
  );

  return (
    <div className={cn('flex flex-col', layout === 'page' ? 'gap-8 lg:flex-row' : 'gap-5')}>
      <div className={cn(layout === 'page' ? 'lg:sticky lg:top-28 lg:w-[44%] lg:self-start' : '', 'flex flex-col gap-4')}>
        {/* Foto grande de ponta a ponta na janela (como nos apps); na página, foto com cantos arredondados. */}
        <div className={cn('relative', layout === 'dialog' && '-mx-5')}>
          {product.kind === 'pizza' && flavorGroup ? (
            <div
              className={cn(
                'flex flex-col items-center gap-3 bg-[radial-gradient(70%_70%_at_50%_40%,rgb(216_48_48/0.35),transparent_70%)] p-6',
                layout === 'dialog' ? 'pb-16 pt-12' : 'rounded-[1.75rem] ring-1 ring-white/8',
              )}
            >
              <PizzaVisual
                flavors={chosenFlavorNames}
                maxFlavors={variant?.maxFlavors ?? 1}
                hasCrust={Boolean(crustGroup && (options[crustGroup.id] ?? []).length)}
              />
            </div>
          ) : (
            <ProductImage
              src={product.imageUrl}
              alt={product.imageAlt}
              name={product.name}
              sizes="(max-width: 1024px) 100vw, 40vw"
              className={layout === 'dialog' ? 'aspect-[4/3] rounded-none sm:aspect-[16/9]' : 'rounded-[1.75rem] ring-1 ring-white/8'}
              priority={layout === 'page'}
            />
          )}
        </div>
        <div className={cn('space-y-3', layout === 'dialog' && 'glass-card relative z-10 -mt-14 rounded-[1.5rem] p-4 sm:p-5')}>
          <div className="flex flex-wrap gap-2 empty:hidden">
            {!product.priceConfirmed ? (
              <Badge className="bg-gold-soft text-gold">Preço em conferência</Badge>
            ) : !orderable ? (
              <Badge tone="dark">Esgotado</Badge>
            ) : null}
            {product.tags.includes('especial-da-casa') ? <Badge className="bg-gold text-ink-950">Especial da casa</Badge> : null}
            {result.ok && result.line.unitDiscount > 0 ? <Badge tone="brand">Promoção</Badge> : null}
            {product.shiftRestriction !== 'any' ? (
              <Badge>
                <Clock className="size-3" aria-hidden /> {SHIFT_NOTE[product.shiftRestriction]}
              </Badge>
            ) : null}
            {product.serves ? <Badge className="bg-gold-soft text-gold">{product.serves}</Badge> : null}
          </div>
          <div className="flex items-start justify-between gap-3">
            {layout === 'page' ? (
              <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">{product.name}</h1>
            ) : (
              // O nome da janela já é lido pelo título dela (oculto); aqui é só o visual.
              <p className="font-display text-2xl font-extrabold leading-tight tracking-tight" aria-hidden>
                {product.name}
              </p>
            )}
            <HeaderPrice product={product} now={now} unitPrice={result.ok ? result.line.unitPrice : null} />
          </div>
          {!product.priceConfirmed ? (
            <Notice tone="warning">Os valores deste item estão em conferência pelo restaurante. Ele poderá ser pedido assim que forem confirmados.</Notice>
          ) : null}
          {product.description || product.shortDescription ? (
            <p className="text-[0.95rem] leading-relaxed text-white/70">{product.description ?? product.shortDescription}</p>
          ) : null}
          {product.kind === 'combo' && product.comboItems.length ? (
            <ul className="space-y-1 rounded-2xl bg-white/5 p-4 text-sm">
              {product.comboItems.map((item) => (
                <li key={`${item.productId}-${item.variantId}`} className="flex items-center gap-2">
                  <Check className="size-4 text-gold" aria-hidden />
                  {item.quantity}x {item.description ?? item.productName}
                  {!item.isAvailable ? <span className="text-danger">(esgotado)</span> : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      <form
        className={cn('flex flex-1 flex-col gap-6', layout === 'page' && 'lg:pt-2')}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {product.variants.length > 0 ? (
          <fieldset className="space-y-2">
            <legend className="mb-2 flex w-full items-center justify-between">
              <span className="font-display text-lg font-bold">
                {product.kind === 'pizza' || product.variants.some((v) => v.sizeCode) ? 'Tamanho' : 'Escolha uma opção'}
              </span>
              <Badge className="bg-white/8 text-white/75">Obrigatório</Badge>
            </legend>
            <div className={cn('grid gap-2', sizeOrder.length >= 3 ? 'grid-cols-2 min-[440px]:grid-cols-3' : 'grid-cols-2')}>
              {sizeOrder.map((v) => (
                <label
                  key={v.id}
                  className={cn(
                    'relative flex cursor-pointer flex-col items-start gap-0.5 rounded-2xl p-3 ring-1 transition-[background-color,box-shadow] duration-150 has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-gold',
                    variantId === v.id
                      ? 'bg-brand-600/20 ring-2 ring-brand-500 shadow-[0_10px_24px_-14px_rgb(216_48_48/0.9)]'
                      : 'bg-white/[0.04] ring-white/10 hover:bg-white/[0.07]',
                    !v.isAvailable && 'cursor-not-allowed opacity-50',
                  )}
                >
                  <input
                    type="radio"
                    name="variant"
                    className="sr-only"
                    checked={variantId === v.id}
                    disabled={!v.isAvailable}
                    onChange={() => selectVariant(v.id)}
                  />
                  {variantId === v.id ? (
                    <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-brand-500 text-white" aria-hidden>
                      <Check className="size-3.5" strokeWidth={3} />
                    </span>
                  ) : null}
                  <span className="pr-5 font-semibold leading-tight">{v.name}</span>
                  <span className="text-xs leading-snug text-white/55">
                    {[v.description, pizzaFlavorsNote(v)].filter(Boolean).join(' · ')}
                    {!v.isAvailable ? ' · esgotado' : ''}
                  </span>
                  <span className="mt-1 text-sm font-bold tabular-nums text-gold">{variantPriceLabel(v)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        {product.kind === 'pizza' && !flavorGroup ? (
          <HalfPicker product={product} variant={variant} pizzas={dialog.pizzas} value={halfId} onChange={setHalfId} now={now} />
        ) : null}

        {groups.map((group) => {
          if (group.kind === 'flavor' && product.kind !== 'pizza') return null;
          const chosen = options[group.id] ?? [];
          const limits =
            group.kind === 'flavor'
              ? flavorLimitsFor(group, variant)
              : group.kind === 'crust'
                ? { min: Math.min(group.minSelect, 1), max: 1 }
                : { min: group.minSelect, max: group.maxSelect };
          const single = limits.max === 1;
          const chosenTags = new Set(chosen.map((id) => group.values.find((v) => v.id === id)?.combinationTag ?? ''));
          const helper =
            group.kind === 'flavor'
              ? `Escolha ${limits.max > 1 ? `de 1 a ${limits.max} sabores` : '1 sabor'}${variant && !variant.allowMixedFlavorTags && limits.max > 1 ? ' do mesmo tipo' : ''}${variant?.flavorPriceRule === 'highest' && limits.max > 1 ? ' · vale o preço do sabor mais caro' : variant?.flavorPriceRule === 'average' && limits.max > 1 ? ' · preço pela média dos sabores' : ''}`
              : limits.min > 0
                ? single
                  ? 'Escolha 1'
                  : `Escolha de ${limits.min} a ${limits.max}`
                : single
                  ? 'Opcional'
                  : `Opcional · até ${limits.max}`;
          return (
            <fieldset key={group.id} className="space-y-2" data-testid={`group-${group.kind}`}>
              <legend className="mb-2 flex w-full items-center justify-between gap-3">
                <span>
                  <span className="block font-display text-lg font-bold">{group.name}</span>
                  <span className="block text-xs text-white/55">
                    {helper}
                    {!variant && product.variants.length > 1 && group.kind !== 'flavor' ? ' · o valor depende do tamanho' : ''}
                  </span>
                </span>
                {limits.min > 0 ? <Badge className="shrink-0 bg-white/8 text-white/75">Obrigatório</Badge> : null}
              </legend>
              <div className="divide-y divide-white/6 overflow-hidden rounded-2xl bg-white/[0.03] ring-1 ring-white/8">
                {group.kind === 'crust' && limits.min === 0 ? (
                  <OptionRow
                    type="radio"
                    name={group.id}
                    checked={chosen.length === 0}
                    onChange={() => setOptions((o) => ({ ...o, [group.id]: [] }))}
                    title="Sem borda recheada"
                  />
                ) : null}
                {group.values.map((value) => {
                  const offered = isOptionOfferedFor(value, variant);
                  const isChosen = chosen.includes(value.id);
                  const tagBlocked =
                    group.kind === 'flavor' &&
                    variant &&
                    !variant.allowMixedFlavorTags &&
                    chosen.length > 0 &&
                    !isChosen &&
                    !chosenTags.has(value.combinationTag ?? '');
                  const full = !single && !isChosen && chosen.length >= limits.max;
                  const disabled = !value.priceConfirmed || !value.isAvailable || !offered || Boolean(tagBlocked) || full;
                  const price = !value.priceConfirmed
                    ? null
                    : group.kind === 'flavor'
                      ? variant && variant.flavorPriceRule !== 'fixed'
                        ? formatBRL(flavorPriceFor(value, variant))
                        : null
                      : variant
                        ? (() => {
                            const p = optionPriceFor(value, variant);
                            return p > 0 ? `+ ${formatBRL(p)}` : group.kind === 'extra' ? 'Grátis' : null;
                          })()
                        : (optionPriceRange(value, product.variants) ?? (group.kind === 'extra' ? 'Grátis' : null));
                  const reason = !value.priceConfirmed
                    ? 'Valor a definir pelo restaurante'
                    : !value.isAvailable
                      ? 'Esgotado'
                      : !offered
                        ? 'Indisponível neste tamanho'
                        : tagBlocked
                          ? 'Não combina com o sabor escolhido'
                          : null;
                  return (
                    <OptionRow
                      key={value.id}
                      type={single ? 'radio' : 'checkbox'}
                      name={group.id}
                      checked={isChosen}
                      disabled={disabled && !isChosen}
                      onChange={() => toggle(group, value.id)}
                      control={group.kind === 'extra' ? 'switch' : undefined}
                      title={value.name}
                      description={reason ?? value.description}
                      price={price}
                      muted={Boolean(reason)}
                    />
                  );
                })}
              </div>
            </fieldset>
          );
        })}

        <div className="space-y-2 empty:hidden">
          <DrinkPicker options={drinkList} picked={drinkSel.picked} onChange={drinkSel.set} />
        </div>
        <div className="space-y-2">
          <label htmlFor={`notes-${product.id}`} className="font-display text-lg font-bold">
            Observações <span className="font-sans text-xs font-normal text-white/55">(opcional)</span>
          </label>
          <textarea
            id={`notes-${product.id}`}
            value={notes}
            onChange={(e) => setNotes(e.target.value.slice(0, 200))}
            maxLength={200}
            placeholder="Ex.: sem cebola, carne bem passada…"
            className="min-h-20 w-full rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-3 text-base placeholder:text-white/35 focus:border-white/30 focus:outline-none focus-visible:outline-3 focus-visible:outline-gold"
          />
          <p className="text-right text-xs text-muted">{notes.length}/200</p>
        </div>

        {result.ok ? (
          <div className="rounded-2xl bg-white/[0.04] p-4 text-sm ring-1 ring-white/8" aria-live="polite">
            <p className="font-semibold">Resumo</p>
            <ul className="mt-1 space-y-0.5 text-muted-strong">
              <li>
                {quantity}x {result.line.productName}
                {result.line.variantName ? ` — ${result.line.variantName}` : ''}
              </li>
              {result.line.summary.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
            <p className="mt-2 flex items-baseline justify-between">
              <span>Preço unitário</span>
              <span className="tabular-nums">
                {result.line.unitDiscount > 0 ? <s className="mr-2 text-muted">{formatBRL(result.line.unitRegular)}</s> : null}
                <strong className="text-gold">{formatBRL(result.line.unitPrice)}</strong>
              </span>
            </p>
          </div>
        ) : touched || (product.kind !== 'pizza' && product.groups.every((g) => g.minSelect === 0)) ? (
          <Notice tone="warning" live>
            {result.error.message}
          </Notice>
        ) : (
          <p className="text-sm text-muted" aria-live="polite">
            {result.error.message}
          </p>
        )}

        {layout === 'page' ? (
          <div className="glass-strong sticky bottom-0 -mx-4 rounded-t-[1.5rem] border-x-0 border-b-0 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:mx-0 sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
            {footer}
          </div>
        ) : null}
        {layout === 'dialog' ? (
          <div className="glass-strong sticky bottom-0 -mx-5 -mb-4 rounded-t-[1.5rem] border-x-0 border-b-0 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            {footer}
          </div>
        ) : null}
      </form>
    </div>
  );
}

function OptionRow({
  type,
  name,
  checked,
  disabled,
  onChange,
  title,
  description,
  price,
  muted,
  control,
}: {
  type: 'radio' | 'checkbox';
  /** "switch": chave liga/desliga (adicionais), como na referência. */
  control?: 'switch';
  name: string;
  checked: boolean;
  disabled?: boolean;
  onChange: () => void;
  title: string;
  description?: string | null;
  price?: string | null;
  muted?: boolean;
}) {
  // Adicionais (várias escolhas) viram chave liga/desliga, como na referência; escolha única, bolinha.
  const isSwitch = type === 'checkbox' && control === 'switch';
  return (
    <label
      className={cn(
        'flex min-h-14 cursor-pointer items-center gap-3 px-4 py-3 transition-colors duration-150 has-[:focus-visible]:bg-white/8',
        checked && 'bg-brand-600/10',
        disabled && 'cursor-not-allowed',
      )}
    >
      <input type={type} name={name} checked={checked} disabled={disabled} onChange={onChange} className="sr-only" />
      {isSwitch ? null : (
        <span
          aria-hidden
          className={cn(
            'grid size-5 shrink-0 place-items-center border-2 transition-colors duration-150',
            type === 'radio' ? 'rounded-full' : 'rounded-md',
            checked ? 'border-brand-500 bg-brand-500 text-white' : 'border-white/25',
            disabled && !checked && 'opacity-40',
          )}
        >
          {checked ? type === 'radio' ? <span className="size-2 rounded-full bg-white" /> : <Check className="size-3.5" strokeWidth={3} /> : null}
        </span>
      )}
      <span className={cn('min-w-0 flex-1', disabled && !checked && 'opacity-50')}>
        <span className="block text-[0.95rem] font-medium">{title}</span>
        {description ? <span className={cn('block text-xs', muted ? 'text-danger' : 'text-white/55')}>{description}</span> : null}
      </span>
      {price ? <span className={cn('text-sm font-semibold tabular-nums text-white/80', disabled && !checked && 'opacity-50')}>{price}</span> : null}
      {isSwitch ? (
        <span
          aria-hidden
          className={cn(
            'relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200',
            checked ? 'bg-brand-600' : 'bg-white/15',
            disabled && !checked && 'opacity-40',
          )}
        >
          <span
            className={cn(
              'absolute left-1 top-1 size-5 rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.4)] transition-transform duration-200 ease-[var(--ease-out-soft)]',
              checked && 'translate-x-5',
            )}
          />
        </span>
      ) : null}
    </label>
  );
}

/** Preço ao lado do nome: o valor da escolha atual ou, antes de escolher, "a partir de". */
function HeaderPrice({ product, now, unitPrice }: { product: CatalogProduct; now: Date; unitPrice: number | null }) {
  const starting = startingPrice(product, now);
  if (unitPrice !== null) return <span className="shrink-0 pt-1 text-xl font-extrabold tabular-nums text-gold">{formatBRL(unitPrice)}</span>;
  if (!starting || (!product.priceConfirmed && starting.current === 0)) return null;
  return (
    <span className="shrink-0 pt-1 text-right leading-tight">
      {product.variants.length > 1 || product.kind === 'pizza' ? (
        <span className="block text-[0.68rem] uppercase tracking-wide text-white/50">a partir de</span>
      ) : null}
      <span className="text-xl font-extrabold tabular-nums text-gold">{formatBRL(starting.current)}</span>
    </span>
  );
}
