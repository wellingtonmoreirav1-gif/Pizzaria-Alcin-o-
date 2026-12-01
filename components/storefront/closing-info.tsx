import { Bike, CalendarX, Flame } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { BusinessHourRow } from '@/lib/business-hours';

const DAY_PLURAL = ['domingos', 'segundas', 'terças', 'quartas', 'quintas', 'sextas', 'sábados'];
const DAY_FULL = ['Aos domingos', 'Às segundas-feiras', 'Às terças-feiras', 'Às quartas-feiras', 'Às quintas-feiras', 'Às sextas-feiras', 'Aos sábados'];

/** "terças" / "terças e quartas" / "segundas, terças e quartas". */
const joinPt = (list: string[]) => (list.length < 2 ? (list[0] ?? '') : `${list.slice(0, -1).join(', ')} e ${list.at(-1)}`);

/**
 * Fechamento da página inicial: o que o cliente precisa saber antes de pedir (informado pelo
 * restaurante), em cartões com ícone (cores do tema: claro ou escuro). O dia de folga vem do horário cadastrado (Painel → Horários), para nunca
 * contradizer a lista de horários do rodapé.
 */
export function ClosingInfo({ delivery, hours }: { delivery: boolean; hours: BusinessHourRow[] }) {
  const closedDays = [0, 1, 2, 3, 4, 5, 6].filter((d) => !hours.some((h) => h.weekday === d && h.isActive));
  const rows: { icon: ReactNode; title: ReactNode; text: string }[] = [
    ...(delivery
      ? [
          {
            icon: <Bike className="size-8 sm:size-9" aria-hidden />,
            title: (
              <>
                Fazemos <span className="italic text-gold">entrega</span>
              </>
            ),
            text: 'Monte o pedido aqui no site e receba em casa. A taxa é confirmada pela equipe no WhatsApp.',
          },
        ]
      : []),
    {
      icon: <Flame className="size-8 sm:size-9" aria-hidden />,
      title: (
        <>
          Rodízio de <span className="italic text-gold">churrasco</span>
        </>
      ),
      text: 'A partir de R$ 49,90. Presencial, no restaurante.',
    },
    // Sem horário cadastrado (dados fora do ar), não afirma nada sobre folga.
    ...(hours.length > 0 && closedDays.length > 0 && closedDays.length < 7
      ? [
          {
            icon: <CalendarX className="size-8 sm:size-9" aria-hidden />,
            title: (
              <>
                {closedDays[0] === 0 || closedDays[0] === 6 ? 'Fechamos aos' : 'Fechamos às'}{' '}
                <span className="italic text-gold">{joinPt(closedDays.map((d) => DAY_PLURAL[d]!))}</span>
              </>
            ),
            text: closedDays.length === 1 ? `${DAY_FULL[closedDays[0]!]} o restaurante não abre.` : 'Nesses dias o restaurante não abre.',
          },
        ]
      : []),
  ];
  return (
    <section aria-labelledby="fechamento-titulo" className="py-16 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="fechamento-titulo" className="text-center font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Bom <span className="italic text-gold">saber</span>
        </h2>
        <ul className={cn('mt-10 grid gap-4 sm:gap-6', rows.length >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2')}>
          {rows.map((r, i) => (
            <li
              key={i}
              className="flex flex-col items-center rounded-[var(--radius-card)] bg-surface px-6 py-8 text-center shadow-[var(--shadow-card)] ring-1 ring-line sm:px-8 sm:py-10"
            >
              <span className="grid size-16 place-items-center rounded-full bg-brand-600 text-white sm:size-20">{r.icon}</span>
              <p className="mt-5 min-w-0 font-display text-[1.75rem] font-bold leading-tight [overflow-wrap:anywhere] sm:text-3xl">{r.title}</p>
              <p className="mt-3 max-w-xs text-pretty text-muted sm:text-lg">{r.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
