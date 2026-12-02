'use client';

import type { ReactNode } from 'react';
import { ShoppingBag } from 'lucide-react';
import { formatBRL, type Cents } from '@/lib/money';
import { Button } from '@/components/ui/button';
import { QuantityStepper } from '@/components/ui/quantity';

/**
 * Rodapé das duas janelas de pedido (produto do cardápio e passo a passo), sempre igual:
 * quantidade numa linha e, embaixo, o botão largo com o total dentro. No celular estreito o
 * total não quebra de linha nem espreme o ícone.
 */
export function OrderFooter({
  quantity,
  onQuantity,
  max,
  total,
  onSubmit,
  disabled,
  label,
  testId,
}: {
  quantity: number;
  onQuantity: (qty: number) => void;
  max?: number | null;
  total: Cents | null;
  onSubmit: () => void;
  disabled?: boolean;
  /** Texto do botão; sem texto, "Adicionar ao pedido" (curto no celular bem estreito). */
  label?: ReactNode;
  testId: string;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-semibold text-white/70">Quantidade</span>
        <QuantityStepper value={quantity} onChange={onQuantity} max={max ?? undefined} />
      </div>
      <Button
        size="lg"
        className="h-auto min-h-14 w-full gap-2 whitespace-normal rounded-full py-2 pl-5 pr-5 shadow-[0_14px_30px_-12px_rgb(216_48_48/0.95)]"
        onClick={onSubmit}
        disabled={disabled}
        data-testid={testId}
      >
        <ShoppingBag className="size-5 shrink-0" aria-hidden />
        <span className="text-left">
          {label ?? (
            <>
              Adicionar<span className="hidden min-[380px]:inline"> ao pedido</span>
            </>
          )}
        </span>
        {total != null ? (
          <span className="ml-auto flex shrink-0 items-center gap-2.5 whitespace-nowrap tabular-nums">
            <span className="h-6 w-px bg-white/35" aria-hidden />
            {formatBRL(total)}
          </span>
        ) : null}
      </Button>
    </div>
  );
}
