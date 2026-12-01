import { cn } from '@/lib/utils';

/**
 * Borda curva entre uma faixa colorida e a página (assinatura do visual novo). Pinta a cor
 * da página (--page-bg: branco no tema claro, preto no escuro) por cima da faixa, formando
 * um arco. `side="bottom"`: a faixa desce no meio (capa). `side="top"`: a faixa sobe no meio (rodapé).
 */
export function CurvedEdge({ side, className }: { side: 'top' | 'bottom'; className?: string }) {
  return (
    <svg
      aria-hidden
      focusable="false"
      viewBox="0 0 1440 96"
      preserveAspectRatio="none"
      className={cn(
        'pointer-events-none absolute inset-x-0 block h-8 w-full text-[var(--page-bg)] sm:h-14 lg:h-20',
        side === 'bottom' ? 'bottom-0' : 'top-0 rotate-180',
        className,
      )}
    >
      <path d="M0 0 Q720 150 1440 0 L1440 96 L0 96 Z" fill="currentColor" />
    </svg>
  );
}
