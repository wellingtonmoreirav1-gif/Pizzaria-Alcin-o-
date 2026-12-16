'use client';

import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import type { PrintableRound } from '@/lib/salao/floor';
import { renderTicketHtml, type PaperMm } from '@/lib/salao/ticket';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { printHtml } from './print';

const DEVICE_KEY = 'alcinao:salao:imprime-desde';
const PRINTED_KEY = 'alcinao:salao:impressos';
const time = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Fortaleza' });

export type PrintSettings = { paperMm: PaperMm; autoPrint: boolean; businessName: string };

function readPrinted(): Set<string> {
  try {
    return new Set(JSON.parse(window.localStorage.getItem(PRINTED_KEY) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}
function savePrinted(ids: Set<string>) {
  try {
    // Guarda só os últimos 300 (o suficiente para um dia de movimento).
    window.localStorage.setItem(PRINTED_KEY, JSON.stringify([...ids].slice(-300)));
  } catch {
    // ignorado
  }
}

/** Uma aba por vez imprime (duas abas abertas no mesmo computador não imprimem em dobro). */
async function withPrintLock(fn: () => Promise<void>) {
  const locks = (navigator as Navigator & { locks?: { request: (name: string, cb: () => Promise<void>) => Promise<void> } }).locks;
  if (locks) await locks.request('alcinao-impressao', fn);
  else await fn();
}

/**
 * Impressão automática dos pedidos dos garçons. Só imprime no computador marcado aqui (o do
 * caixa, com a impressora térmica). Ao marcar, os pedidos que já estavam na tela contam como
 * impressos; depois, cada pedido novo sai uma vez (a lista dos impressos fica no computador, sem
 * depender do relógio dele). Se a tela ficou fechada, ao abrir imprime o que ainda está na
 * cozinha e não saiu. A lista vem do servidor e se atualiza sozinha (tempo real ou a cada 15 s).
 */
export function AutoPrinter({ rounds, settings }: { rounds: PrintableRound[]; settings: PrintSettings }) {
  const [since, setSince] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- preferência deste computador, lida depois de hidratar
      setSince(window.localStorage.getItem(DEVICE_KEY));
    } catch {
      // ignorado
    }
  }, []);

  useEffect(() => {
    if (!since || !settings.autoPrint) return;
    // Só o que ainda está na cozinha (recebido ou em preparo) e nunca saiu neste computador.
    const pending = rounds.filter((r) => r.status === 'accepted' || r.status === 'preparing');
    if (pending.length === 0) return;
    void withPrintLock(async () => {
      const printed = readPrinted();
      for (const round of pending) {
        if (printed.has(round.id)) continue;
        // Marca antes de imprimir: se a impressora travar, não sai repetido depois.
        printed.add(round.id);
        savePrinted(printed);
        await printHtml(renderTicketHtml(round, settings));
        setLast(`${round.tableLabel ?? 'Mesa'} às ${time.format(new Date(round.createdAt))}`);
      }
    });
  }, [rounds, since, settings]);

  function toggle() {
    const next = since ? null : new Date().toISOString();
    try {
      if (next) {
        window.localStorage.setItem(DEVICE_KEY, next);
        // Os pedidos que já estavam na tela não saem de novo.
        const printed = readPrinted();
        for (const r of rounds) printed.add(r.id);
        savePrinted(printed);
      } else window.localStorage.removeItem(DEVICE_KEY);
    } catch {
      // ignorado
    }
    setSince(next);
  }

  function testPrint() {
    void printHtml(
      renderTicketHtml(
        {
          code: 'TESTE',
          tableLabel: 'Teste da impressora',
          createdAt: new Date().toISOString(),
          staffName: null,
          notes: 'Se este papel saiu certo, a impressão está pronta.',
          items: [{ quantity: 1, name: 'Item de teste', variantName: null, details: [], notes: null }],
        },
        settings,
      ),
    );
  }

  const on = Boolean(since) && settings.autoPrint;
  return (
    <section
      aria-labelledby="impressao"
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4',
        on ? 'border-table-free/50 bg-table-free/10' : 'border-line bg-white',
      )}
      data-testid="auto-printer"
      data-printing={on ? 'on' : 'off'}
    >
      <div className="flex min-w-0 items-start gap-3">
        <Printer className={cn('mt-0.5 size-6 shrink-0', on ? 'text-success-600' : 'text-muted')} aria-hidden />
        <div className="min-w-0">
          <h2 id="impressao" className="font-bold">
            {!settings.autoPrint ? 'Impressão automática desligada' : on ? 'Este computador imprime os pedidos dos garçons' : 'Este computador não imprime'}
          </h2>
          <p className="text-sm text-muted">
            {!settings.autoPrint
              ? 'Ligue em Painel → Mesas e impressão.'
              : on
                ? `Papel de ${settings.paperMm} mm. ${last ? `Último impresso: ${last}.` : 'Cada pedido novo sai uma vez.'} Deixe esta tela aberta.`
                : 'Ligue só no computador do caixa, onde a impressora térmica está ligada.'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={testPrint}>
          Imprimir teste
        </Button>
        {settings.autoPrint ? (
          <Button size="sm" variant={on ? 'ghost' : 'primary'} onClick={toggle} aria-pressed={on} data-testid="auto-printer-toggle">
            {on ? 'Parar de imprimir aqui' : 'Imprimir neste computador'}
          </Button>
        ) : null}
      </div>
      <details className="w-full text-sm text-muted-strong [&_li]:ml-5 [&_li]:list-decimal">
        <summary className="cursor-pointer font-semibold text-fg">Como fazer o papel sair sozinho (sem a janela de impressão)</summary>
        <ol className="mt-2 space-y-1">
          <li>Instale o programa (driver) da impressora térmica e deixe-a como impressora padrão do computador, com o papel de {settings.paperMm} mm.</li>
          <li>
            Crie um atalho do Google Chrome (ou Edge) na área de trabalho. Clique com o botão direito → Propriedades → no campo “Destino”, acrescente no final:{' '}
            <code className="rounded bg-mist px-1">--kiosk-printing</code>
          </li>
          <li>Feche todas as janelas do navegador, abra pelo atalho novo e entre em Painel → Salão.</li>
          <li>Toque em “Imprimir neste computador” e depois em “Imprimir teste”. Deixe esta tela aberta e o computador sem entrar em descanso.</li>
        </ol>
        <p className="mt-2">Sem esse atalho, a janela de impressão aparece a cada pedido: é só tocar em “Imprimir”.</p>
      </details>
    </section>
  );
}

/** "Imprimir de novo": 2ª via de um pedido (papel enroscou, acabou ou molhou). */
export function ReprintButton({ round, settings }: { round: PrintableRound; settings: PrintSettings }) {
  return (
    <Button size="sm" variant="outline" onClick={() => void printHtml(renderTicketHtml(round, { ...settings, reprint: true }))}>
      <Printer className="size-4" aria-hidden /> Imprimir de novo
    </Button>
  );
}
