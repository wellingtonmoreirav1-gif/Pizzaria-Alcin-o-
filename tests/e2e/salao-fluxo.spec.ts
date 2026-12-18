import { devices, expect, test, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { openAllDay, sql } from './db';
import { PASSWORD, USERS } from './global-setup';
import { addDrink, clearClientState, fillCustomer } from './helpers';

/**
 * Salão, etapa 6 (Issue #67): o fluxo completo com todos os aparelhos ao mesmo tempo —
 * cliente no site, garçom no celular, cozinha, caixa no notebook (com impressora) e gerente
 * nos relatórios. Nada é ajustado direto no banco: tudo acontece pelas telas.
 */
async function login(page: Page, email: string, next: string) {
  await page.goto(`/admin/login?next=${next}`);
  await page.waitForLoadState('networkidle');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/admin/login'));
}

async function resetSalon() {
  await sql('delete from public.orders where tab_id is not null');
  await sql('delete from public.table_tabs');
  await sql('delete from public.dining_tables');
}

test.beforeEach(async () => {
  await openAllDay();
  await resetSalon();
  await sql(`insert into public.dining_tables (label, sort_order) values ('Mesa 1', 1), ('Mesa 2', 2)`);
});
test.afterAll(resetSalon);

type Prints = Window & { __prints?: string[] };

async function device(browser: Browser, base: BrowserContextOptions, profile: BrowserContextOptions, print = false) {
  const ctx = await browser.newContext({ ...profile, ...base });
  if (print) {
    // Conta as impressões (o navegador imprime numa moldura invisível) e guarda o texto do papel.
    await ctx.addInitScript(() => {
      window.print = () => {
        const top = window.top as Prints;
        top.__prints = [...(top.__prints ?? []), document.body?.textContent ?? ''];
      };
    });
  }
  return { ctx, page: await ctx.newPage() };
}

test('fluxo completo: site e garçom → cozinha → impressora → conta paga → mesa livre → relatório', async ({ browser }) => {
  test.setTimeout(180_000);
  const base = {
    baseURL: test.info().project.use.baseURL ?? `http://localhost:${process.env.E2E_PORT ?? 3100}`,
    locale: 'pt-BR',
    timezoneId: 'America/Fortaleza',
  };
  const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } };
  const customer = await device(browser, base, devices['Pixel 7']);
  const waiter = await device(browser, base, devices['Pixel 7']);
  const kitchen = await device(browser, base, desktop);
  const cashier = await device(browser, base, desktop, true);
  const manager = await device(browser, base, desktop);
  const prints = () => cashier.page.evaluate(() => (window as Prints).__prints ?? []);
  const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });

  try {
    // Abertura: caixa liga a impressão; cozinha abre a tela dela.
    await login(cashier.page, USERS.attendant, '/admin/salao');
    await cashier.page.goto('/admin/salao');
    await cashier.page.getByTestId('auto-printer-toggle').click();
    await expect(cashier.page.getByTestId('auto-printer')).toHaveAttribute('data-printing', 'on');
    await login(kitchen.page, USERS.kitchen, '/cozinha');
    await expect(kitchen.page).toHaveURL(/\/cozinha$/);

    // 1) Pedido do SITE (retirada): o atendente aceita e ele vai para a cozinha, sem dados pessoais.
    await clearClientState(customer.page);
    await addDrink(customer.page);
    await customer.page.goto('/checkout');
    await customer.page.waitForLoadState('networkidle');
    await customer.page.getByText('Retirada no local').click();
    await customer.page.getByTestId('next-step').click();
    await fillCustomer(customer.page, 'Cliente Fluxo', '83977776666');
    await customer.page.getByTestId('next-step').click();
    await customer.page.getByText('Pix').click();
    await customer.page.getByTestId('next-step').click();
    await customer.page.getByText('Confirmo que os itens').click();
    await customer.page.getByTestId('submit-order').click();
    await expect(customer.page).toHaveURL(/\/pedido\/ALC-/);
    const siteCode = /ALC-[0-9A-Z]{6}/.exec(customer.page.url())?.[0] as string;

    const office = await cashier.ctx.newPage();
    await office.goto('/admin/pedidos?status=abertos');
    await office.getByTestId('admin-order-row').filter({ hasText: siteCode }).click();
    await office.getByRole('button', { name: 'Aceitar pedido' }).click();
    await expect(office.getByRole('button', { name: 'Iniciar preparo' })).toBeVisible();
    await office.close();

    const siteCard = kitchen.page.getByTestId('kitchen-order').filter({ hasText: siteCode });
    await expect(siteCard).toBeVisible({ timeout: 25_000 });
    await expect(siteCard).toContainText('Retirada');
    await expect(siteCard).not.toContainText('Cliente Fluxo');
    await expect(siteCard).not.toContainText('77776666');

    // 2) GARÇOM: abre a Mesa 1 e envia o pedido com observação.
    await login(waiter.page, USERS.waiter, '/garcom');
    await waiter.page.getByTestId('table-card').filter({ hasText: 'Mesa 1' }).click();
    await waiter.page.getByTestId('waiter-add-items').click();
    await waiter.page.getByTestId('waiter-menu-item').filter({ hasText: '[EXEMPLO] Refrigerante' }).click();
    await waiter.page.getByRole('dialog').getByText('2 litros (exemplo)').click();
    await waiter.page.getByTestId('add-to-cart').filter({ visible: true }).click();
    await waiter.page.getByTestId('waiter-review').click();
    await waiter.page.getByLabel('Observação para a cozinha (opcional)').fill('Bem gelado');
    await waiter.page.getByTestId('waiter-send').click();
    await expect(waiter.page.getByText(/Pedido enviado para a cozinha/)).toBeVisible();

    // 3) IMPRESSORA do caixa: sai um papel da mesa (o pedido do site não é impresso).
    await expect(cashier.page.getByTestId('table-card').filter({ hasText: 'Mesa 1' })).toHaveAttribute('data-state', 'preparing', {
      timeout: 25_000,
    });
    await expect.poll(async () => (await prints()).length, { timeout: 15_000 }).toBe(1);
    const [ticket] = await prints();
    expect(ticket).toContain('Mesa 1');
    expect(ticket).toContain('Bem gelado');
    expect(ticket).not.toContain(siteCode);

    // 4) COZINHA: prepara e marca pronto; o garçom vê na hora e leva à mesa.
    const roundCard = kitchen.page.getByTestId('kitchen-order').filter({ hasText: 'Mesa 1' });
    await expect(roundCard).toBeVisible({ timeout: 25_000 });
    await expect(roundCard).toContainText('Bem gelado');
    await roundCard.getByTestId('kitchen-advance').click();
    await expect(roundCard).toHaveAttribute('data-status', 'preparing');
    await roundCard.getByTestId('kitchen-advance').click();
    await expect(roundCard).toHaveAttribute('data-status', 'ready');
    const round = waiter.page.getByTestId('waiter-round').first();
    await expect(round).toHaveAttribute('data-status', 'ready', { timeout: 25_000 });
    await waiter.page.getByRole('button', { name: 'Levei à mesa' }).click();
    await expect(round).toHaveAttribute('data-status', 'completed');
    await expect(kitchen.page.getByTestId('kitchen-order').filter({ hasText: 'Mesa 1' })).toHaveCount(0, { timeout: 25_000 });

    // 5) Antes de pagar: entregue não é venda — o relatório mostra a mesa em aberto.
    const [roundRow] = await sql<{ total: string }>(`select total::text from public.orders where tab_id is not null`);
    const total = Math.round(Number(roundRow?.total) * 100);
    await login(manager.page, USERS.manager, '/admin/relatorios');
    await manager.page.goto('/admin/relatorios?periodo=hoje');
    const salonTile = manager.page.getByText('Salão (contas pagas)', { exact: true }).locator('..');
    await expect(salonTile).toContainText('R$ 0,00');
    await expect(salonTile).toContainText('1 mesa(s) ainda em aberto');

    // 6) Cliente pede a conta: a mesa fica cinza no caixa.
    await waiter.page.getByTestId('waiter-request-bill').click();
    await expect(cashier.page.getByTestId('table-card').filter({ hasText: 'Mesa 1' })).toHaveAttribute('data-state', 'closing', {
      timeout: 25_000,
    });

    // 7) CAIXA: confere e fecha a conta no Pix; a mesa fica livre para todos.
    await cashier.page.getByTestId('table-card').filter({ hasText: 'Mesa 1' }).click();
    const panel = cashier.page.getByTestId('close-tab');
    await expect(panel).toContainText(brl(total));
    await expect(panel.getByTestId('remaining')).toContainText('0,00');
    await panel.getByRole('button', { name: /Fechar conta/ }).click();
    await cashier.page.waitForURL(/\/admin\/salao\/contas\/[0-9a-f-]+\?fechada=1/);
    await expect(cashier.page.getByText('Conta fechada. Mesa 1 está livre.')).toBeVisible();
    await waiter.page.goto('/garcom');
    await expect(waiter.page.getByTestId('table-card').filter({ hasText: 'Mesa 1' })).toHaveAttribute('data-state', 'free');

    // 8) GERENTE: agora a conta paga entra nas vendas, na modalidade do salão e no Pix.
    await manager.page.reload();
    await expect(salonTile).toContainText(brl(total));
    await expect(salonTile).toContainText('1 conta(s)');
    await expect(manager.page.getByText('Mesas do salão (contas pagas)')).toBeVisible();
    const [tab] = await sql<{ status: string; total: string; methods: string }>(
      `select t.status, t.total::text, (select string_agg(method::text, ',') from public.tab_payments p where p.tab_id = t.id) as methods
       from public.table_tabs t`,
    );
    expect(tab).toEqual({ status: 'closed', total: (total / 100).toFixed(2), methods: 'pix' });

    // O pedido do site segue com a cozinha (pronto → atendente entrega).
    await siteCard.getByTestId('kitchen-advance').click();
    await expect(siteCard).toHaveAttribute('data-status', 'preparing');
  } finally {
    for (const d of [customer, waiter, kitchen, cashier, manager]) await d.ctx.close();
  }
});
