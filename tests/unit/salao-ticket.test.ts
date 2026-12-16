import { describe, expect, it } from 'vitest';
import { renderTicketHtml, type TicketRound } from '@/lib/salao/ticket';

const round: TicketRound = {
  code: 'ALC-ABC123',
  tableLabel: 'Mesa 3',
  createdAt: '2026-12-16T22:05:00Z',
  staffName: 'João',
  notes: 'Servir tudo junto',
  items: [
    { quantity: 2, name: 'Pizza ½ Calabresa + ½ Frango', variantName: 'Grande (G)', details: ['Borda: Catupiry'], notes: 'Sem cebola' },
    { quantity: 1, name: 'Coca-Cola', variantName: '2 litros', details: [], notes: null },
  ],
};

describe('papel do pedido (impressora térmica)', () => {
  it('traz mesa, horário no fuso da loja, garçom, itens, escolhas e observações', () => {
    const html = renderTicketHtml(round, { paperMm: 80, businessName: 'Alcinão' });
    expect(html).toContain('ALCINÃO · COZINHA');
    expect(html).toContain('Mesa 3');
    expect(html).toContain('16/12, 19:05');
    expect(html).toContain('ALC-ABC123');
    expect(html).toContain('Garçom: João');
    expect(html).toContain('2x</b> <b>Pizza ½ Calabresa + ½ Frango</b> <span>(Grande (G))</span>');
    expect(html).toContain('- Borda: Catupiry');
    expect(html).toContain('OBS: Sem cebola');
    expect(html).toContain('OBS DO PEDIDO: Servir tudo junto');
    expect(html).not.toContain('2ª VIA');
  });

  it('usa a largura do rolo: 80 mm (72 úteis) ou 58 mm (48 úteis)', () => {
    expect(renderTicketHtml(round, { paperMm: 80, businessName: 'Alcinão' })).toContain('size: 80mm auto');
    const narrow = renderTicketHtml(round, { paperMm: 58, businessName: 'Alcinão' });
    expect(narrow).toContain('size: 58mm auto');
    expect(narrow).toContain('width: 48mm');
  });

  it('marca a 2ª via e não deixa texto virar código', () => {
    const html = renderTicketHtml({ ...round, notes: '<script>alert(1)</script>', staffName: null }, { paperMm: 80, businessName: 'Alcinão', reprint: true });
    expect(html).toContain('2ª VIA');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('Garçom:');
  });
});
