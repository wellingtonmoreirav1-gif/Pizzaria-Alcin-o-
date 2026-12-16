'use client';

import { createContext, useContext } from 'react';
import type { CatalogProduct } from '@/types/catalog';
import type { CartLine } from '@/components/cart/cart-context';

/*
 * Contexto do montador de produto, separado de product-dialog.tsx para que o
 * montador (product-customizer) use o contexto sem importar o diálogo que o renderiza.
 */

interface ProductDialogValue {
  open: (product: CatalogProduct, fetchedAt: string, editLine?: CartLine | null, variantId?: string | null, otherFlavorIds?: string[]) => void;
  /** Adiciona direto quando o produto não precisa de escolhas; senão abre o montador. */
  quickAdd: (product: CatalogProduct, fetchedAt: string) => void;
  /** Adiciona com o tamanho escolhido, sem adicionais (pedido passo a passo). Devolve o nome do item no carrinho, ou null se não deu. */
  addDirect: (product: CatalogProduct, variantId: string | null, quantity?: number, opts?: AddDirectOptions) => string | null;
  /** Sabores de pizza para completar a pizza de 2 ou 3 sabores. */
  pizzas: CatalogProduct[];
  /** Bebidas oferecidas dentro da janela do pedido (DrinkPicker). */
  drinks: CatalogProduct[];
  /** Onde o item vai, nas mensagens: "carrinho" (site) ou "pedido" (garçom, pedido da mesa). */
  addedTo: string;
}

export interface AddDirectOptions {
  silent?: boolean;
  /** Pizza de 2 ou 3 sabores: os outros sabores, na ordem escolhida. */
  flavors?: CatalogProduct[];
}

export const ProductDialogContext = createContext<ProductDialogValue | null>(null);

export function useProductDialog() {
  const ctx = useContext(ProductDialogContext);
  if (!ctx) throw new Error('useProductDialog precisa estar dentro de ProductDialogProvider');
  return ctx;
}
