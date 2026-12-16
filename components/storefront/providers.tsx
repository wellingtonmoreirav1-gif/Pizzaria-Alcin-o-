'use client';

import type { ReactNode } from 'react';
import type { CatalogProduct } from '@/types/catalog';
import { ToastProvider } from '@/components/ui/toast';
import { CartProvider } from '@/components/cart/cart-context';
import { FavoritesProvider } from './favorites-context';
import { ProductDialogProvider } from './product-dialog';

/**
 * `drinks`: bebidas oferecidas dentro da janela do pedido (ver DrinkPicker).
 * `pizzas`: sabores para a segunda metade da pizza metade/metade.
 */
export function StoreProviders({
  children,
  drinks,
  pizzas,
  cartStorageKey,
  addedTo,
}: {
  children: ReactNode;
  drinks?: CatalogProduct[];
  pizzas?: CatalogProduct[];
  /** Carrinho separado (ex.: o pedido em montagem de cada mesa, no celular do garçom). */
  cartStorageKey?: string;
  /** Nas mensagens: "carrinho" (site) ou "pedido" (garçom). */
  addedTo?: string;
}) {
  return (
    <ToastProvider>
      <CartProvider storageKey={cartStorageKey}>
        <FavoritesProvider>
          <ProductDialogProvider drinks={drinks} pizzas={pizzas} addedTo={addedTo}>
            {children}
          </ProductDialogProvider>
        </FavoritesProvider>
      </CartProvider>
    </ToastProvider>
  );
}
