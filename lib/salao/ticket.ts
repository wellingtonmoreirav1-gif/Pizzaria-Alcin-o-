/**
 * Papel do pedido para a impressora térmica do caixa (58 ou 80 mm). Puro: só monta o HTML
 * que o navegador imprime (testado em tests/unit/salao-ticket.test.ts).
 */

export interface TicketRound {
  code: string;
  tableLabel: string | null;
  createdAt: string;
  staffName: string | null;
  notes: string | null;
  items: { quantity: number; name: string; variantName: string | null; details: string[]; notes: string | null }[];
}

export type PaperMm = 58 | 80;

const time = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'America/Fortaleza',
});

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const money = (cents: number) => brl.format(cents / 100).replace(/\s/g, ' ');

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

/**
 * Documento completo, pronto para imprimir: mesa em letras grandes, horário, garçom, itens com
 * quantidade, escolhas e observações em destaque. Largura útil: 72 mm (rolo de 80) ou 48 mm
 * (rolo de 58). `reprint` marca "2ª VIA" para a cozinha não preparar duas vezes.
 */
function documentHtml(title: string, paperMm: PaperMm, extraCss: string, body: string): string {
  const width = paperMm === 58 ? 48 : 72;
  const base = paperMm === 58 ? 11 : 13;
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${escapeHtml(title)}</title>
<style>
  @page { size: ${paperMm}mm auto; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000; }
  body { width: ${width}mm; margin: 0 auto; padding: 3mm 0 6mm; font: ${base}px/1.3 ui-monospace, "Courier New", monospace; }
  .center { text-align: center; }
  .shop { font-weight: 700; letter-spacing: 0.05em; }
  .table { font-size: ${base * 2}px; font-weight: 800; margin: 2mm 0 1mm; }
  .meta, .row { display: flex; justify-content: space-between; gap: 2mm; }
  hr { border: 0; border-top: 1px dashed #000; margin: 2mm 0; }
  ul { list-style: none; margin: 0; padding: 0; }
  .detail { padding-left: 3ch; }
  ${extraCss.replaceAll('BASE2', `${base + 2}px`).replaceAll('BASE4', `${base + 4}px`)}
</style>
</head>
<body>
${body}
</body>
</html>`;
}

export interface BillTicket {
  tableLabel: string;
  openedAt: string;
  /** Quando foi impressa (pré-conta) ou fechada (recibo). */
  at: string;
  items: { quantity: number; name: string; variantName: string | null; details: string[]; lineTotal: number }[];
  /** Centavos. */
  total: number;
  /** Conta já paga: formas usadas e troco. */
  payments?: { label: string; amount: number; received: number | null }[];
  change?: number;
}

/**
 * Conta da mesa para o cliente conferir (antes de pagar) ou recibo depois de fechar. Sem
 * taxa de serviço. Não é cupom fiscal.
 */
export function renderBillHtml(bill: BillTicket, opts: { paperMm: PaperMm; businessName: string }): string {
  const items = bill.items
    .map(
      (item) => `
      <li>
        <div class="row"><span>${item.quantity}x ${escapeHtml(item.name)}${item.variantName ? ` (${escapeHtml(item.variantName)})` : ''}</span><span class="price">${money(item.lineTotal)}</span></div>
        ${item.details.map((d) => `<div class="detail">- ${escapeHtml(d)}</div>`).join('')}
      </li>`,
    )
    .join('');
  const paid = bill.payments?.length
    ? `<hr><div><b>PAGAMENTO</b></div>${bill.payments
        .map(
          (p) =>
            `<div class="row"><span>${escapeHtml(p.label)}</span><span>${money(p.amount)}</span></div>${p.received !== null && p.received > p.amount ? `<div class="row detail"><span>recebido</span><span>${money(p.received)}</span></div>` : ''}`,
        )
        .join('')}${bill.change ? `<div class="row total"><span>TROCO</span><span>${money(bill.change)}</span></div>` : ''}`
    : '';
  const body = `
  <div class="center shop">${escapeHtml(opts.businessName.toUpperCase())}</div>
  <div class="center">${bill.payments?.length ? 'CONTA PAGA' : 'CONFERÊNCIA DA CONTA'}</div>
  <div class="center table">${escapeHtml(bill.tableLabel)}</div>
  <div class="meta"><span>Aberta ${escapeHtml(time.format(new Date(bill.openedAt)))}</span><span>${escapeHtml(time.format(new Date(bill.at)))}</span></div>
  <hr>
  <ul>${items}</ul>
  <hr>
  <div class="row total"><span>TOTAL</span><span>${money(bill.total)}</span></div>
  <div class="center small">Sem taxa de serviço</div>
  ${paid}
  <hr>
  <div class="center small">Não é documento fiscal</div>`;
  return documentHtml(
    `Conta ${bill.tableLabel}`,
    opts.paperMm,
    'li { margin: 0 0 1mm; } .price { white-space: nowrap; } .total { font-size: BASE4; font-weight: 800; } .small { font-size: 0.9em; }',
    body,
  );
}

export function renderTicketHtml(round: TicketRound, opts: { paperMm: PaperMm; businessName: string; reprint?: boolean }): string {
  const width = opts.paperMm === 58 ? 48 : 72;
  const base = opts.paperMm === 58 ? 11 : 13;
  const items = round.items
    .map(
      (item) => `
      <li>
        <div class="item"><b class="qty">${item.quantity}x</b> <b>${escapeHtml(item.name)}</b>${item.variantName ? ` <span>(${escapeHtml(item.variantName)})</span>` : ''}</div>
        ${item.details.map((d) => `<div class="detail">- ${escapeHtml(d)}</div>`).join('')}
        ${item.notes ? `<div class="note">OBS: ${escapeHtml(item.notes)}</div>` : ''}
      </li>`,
    )
    .join('');
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>${escapeHtml(round.code)}</title>
<style>
  @page { size: ${opts.paperMm}mm auto; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000; }
  body { width: ${width}mm; margin: 0 auto; padding: 3mm 0 6mm; font: ${base}px/1.3 ui-monospace, "Courier New", monospace; }
  .center { text-align: center; }
  .shop { font-weight: 700; letter-spacing: 0.05em; }
  .reprint { font-weight: 700; border: 1px solid #000; padding: 1mm; margin: 1mm 0; }
  .table { font-size: ${base * 2}px; font-weight: 800; margin: 2mm 0 1mm; }
  .meta { display: flex; justify-content: space-between; gap: 2mm; }
  hr { border: 0; border-top: 1px dashed #000; margin: 2mm 0; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { margin: 0 0 2mm; }
  .item { font-size: ${base + 2}px; }
  .qty { display: inline-block; min-width: 3ch; }
  .detail { padding-left: 3ch; }
  .note { font-weight: 800; padding-left: 3ch; }
  .order-note { font-weight: 800; border: 1px solid #000; padding: 1mm; }
</style>
</head>
<body>
  <div class="center shop">${escapeHtml(opts.businessName.toUpperCase())} · COZINHA</div>
  ${opts.reprint ? '<div class="center reprint">2ª VIA — JÁ IMPRESSO ANTES</div>' : ''}
  <div class="center table">${escapeHtml(round.tableLabel ?? 'Mesa')}</div>
  <div class="meta"><span>${escapeHtml(time.format(new Date(round.createdAt)))}</span><span>${escapeHtml(round.code)}</span></div>
  ${round.staffName ? `<div>Garçom: ${escapeHtml(round.staffName)}</div>` : ''}
  <hr>
  <ul>${items}</ul>
  ${round.notes ? `<hr><div class="order-note">OBS DO PEDIDO: ${escapeHtml(round.notes)}</div>` : ''}
  <hr>
</body>
</html>`;
}

/**
 * Itens da conta: junta os pedidos não cancelados da mesa e soma itens iguais (mesmo nome,
 * tamanho e escolhas), como "3x Coca-Cola lata".
 */
export function billItems(
  rounds: { status: string; items: { quantity: number; name: string; variantName: string | null; details: string[]; lineTotal: number }[] }[],
): BillTicket['items'] {
  const merged = new Map<string, BillTicket['items'][number]>();
  for (const round of rounds) {
    if (round.status === 'cancelled') continue;
    for (const item of round.items) {
      const key = JSON.stringify([item.name, item.variantName, item.details]);
      const current = merged.get(key);
      if (current) {
        current.quantity += item.quantity;
        current.lineTotal += item.lineTotal;
      } else {
        merged.set(key, { quantity: item.quantity, name: item.name, variantName: item.variantName, details: [...item.details], lineTotal: item.lineTotal });
      }
    }
  }
  return [...merged.values()];
}
