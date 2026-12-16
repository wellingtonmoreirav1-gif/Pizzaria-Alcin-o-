'use client';

import { useCallback, useMemo, useState, type ReactNode } from 'react';
import type { CatalogProduct, LineSelection } from '@/types/catalog';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { otherFlavorFields, priceLine } from '@/lib/pricing';
import { useCart, type CartLine } from '@/components/cart/cart-context';
import { ProductCustomizer } from './product-customizer';
import { type AddDirectOptions, ProductDialogContext } from './product-dialog-context';

export { useProductDialog } from './product-dialog-context';

interface DialogState {
  product: CatalogProduct;
  fetchedAt: string;
  editLine?: CartLine | null;
  /** Tamanho já escolhido (ex.: no pedido passo a passo). */
  variantId?: string | null;
  /** Outros sabores já escolhidos (pizza de 2 ou 3 sabores). */
  otherFlavorIds?: string[];
}

/** Abre o montador quando há escolhas a fazer (tamanho, opções disponíveis ou obrigatórias). */
export function needsCustomization(product: CatalogProduct): boolean {
  if (product.kind === 'pizza') return true;
  if (product.variants.length > 1) return true;
  return product.groups.some((g) => g.minSelect > 0 || g.values.some((v) => v.isAvailable && v.priceConfirmed));
}

const NONE: CatalogProduct[] = [];

export function ProductDialogProvider({
  children,
  drinks = NONE,
  pizzas = NONE,
  addedTo = 'carrinho',
}: {
  children: ReactNode;
  drinks?: CatalogProduct[];
  pizzas?: CatalogProduct[];
  addedTo?: string;
}) {
  const [state, setState] = useState<DialogState | null>(null);
  const cart = useCart();
  const toast = useToast();

  const open = useCallback((product: CatalogProduct, fetchedAt: string, editLine?: CartLine | null, variantId?: string | null, otherFlavorIds?: string[]) => {
    setState({ product, fetchedAt, editLine, variantId, otherFlavorIds });
  }, []);

  /** Adiciona direto ao carrinho (tamanho já escolhido, sem adicionais). Retorna o nome do item, ou null se não deu. */
  const addDirect = useCallback(
    (product: CatalogProduct, variantId: string | null, quantity = 1, opts: AddDirectOptions = {}) => {
      const flavors = opts.flavors ?? [];
      const selection: LineSelection = { productId: product.id, variantId, options: {}, quantity, ...otherFlavorFields(flavors.map((f) => f.id)) };
      const result = priceLine(product, selection, { now: new Date(), openShifts: null }, flavors[0], flavors[1]);
      if (!result.ok) {
        toast(result.error.message, 'error');
        return null;
      }
      cart.add({
        ...selection,
        notes: null,
        slug: product.slug,
        name: result.line.productName,
        variantName: result.line.variantName,
        summary: result.line.summary,
        imageUrl: product.imageUrl,
        unitPrice: result.line.unitPrice,
        unitRegular: result.line.unitRegular,
        maxQuantity: product.maxQuantity,
      });
      if (!opts.silent) toast(`Adicionado ao ${addedTo}: ${result.line.productName}`);
      return result.line.productName;
    },
    [cart, toast, addedTo],
  );

  const quickAdd = useCallback(
    (product: CatalogProduct, fetchedAt: string) => {
      if (needsCustomization(product)) {
        setState({ product, fetchedAt });
        return;
      }
      addDirect(product, product.variants[0]?.id ?? null);
    },
    [addDirect],
  );

  const value = useMemo(() => ({ open, quickAdd, addDirect, drinks, pizzas, addedTo }), [open, quickAdd, addDirect, drinks, pizzas, addedTo]);

  return (
    <ProductDialogContext value={value}>
      {children}
      {state ? (
        <Dialog
          open
          onClose={() => setState(null)}
          title={state.product.name}
          description={state.product.categoryName}
          side="bottom"
          bare
          className="ring-1 ring-white/8 sm:max-w-3xl"
        >
          <ProductCustomizer
            key={`${state.product.id}-${state.editLine?.lineId ?? 'new'}`}
            product={state.product}
            fetchedAt={state.fetchedAt}
            editLine={state.editLine}
            initialVariantId={state.variantId}
            initialFlavorIds={state.otherFlavorIds}
            onDone={() => setState(null)}
          />
        </Dialog>
      ) : null}
    </ProductDialogContext>
  );
}
