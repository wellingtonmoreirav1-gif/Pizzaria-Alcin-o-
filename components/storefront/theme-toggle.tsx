'use client';

import { Moon, Sun } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Mesma chave e valores do script de app/layout.tsx (aplica o tema antes de a página aparecer). */
const STORAGE_KEY = 'alcinao-tema';
type Theme = 'claro' | 'escuro';

/**
 * Alterna entre o tema escuro (padrão) e o claro. O tema fica no atributo data-tema do <html>,
 * então a troca é instantânea, sem recarregar a página nem renderizar de novo. Os dois ícones
 * vêm no HTML e o CSS mostra o certo: nada muda entre o servidor e o navegador.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const toggle = () => {
    const root = document.documentElement;
    const next: Theme = root.dataset.tema === 'claro' ? 'escuro' : 'claro';
    root.dataset.tema = next;
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Navegação privada ou armazenamento bloqueado: vale só nesta visita.
    }
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'claro' ? '#ffffff' : '#0f0b0b');
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className={cn('grid size-11 place-items-center rounded-full text-fg transition-colors hover:bg-mist', className)}
      data-testid="theme-toggle"
    >
      {/* O ícone mostra o tema para onde o botão leva: sol no escuro, lua no claro. */}
      <Sun className="size-5 tema-claro:hidden" aria-hidden />
      <Moon className="hidden size-5 tema-claro:block" aria-hidden />
      <span className="sr-only tema-claro:hidden">Mudar para o tema claro</span>
      <span className="sr-only hidden tema-claro:inline">Mudar para o tema escuro</span>
    </button>
  );
}
