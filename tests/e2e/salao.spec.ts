import { devices, expect, test, type Page } from '@playwright/test';
import { openAllDay, sql } from './db';
import { PASSWORD, USERS } from './global-setup';

/** Salão, etapa 2 (garçom no celular): mesa → cardápio → conferir → enviar → acompanhar. */
async function login(page: Page, email: string, next = '/garcom') {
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

test('garçom abre a mesa, monta o pedido, envia para a cozinha e acompanha até a conta', async ({ page }) => {
  await login(page, USERS.waiter);
  // O garçom cai direto nas mesas (o painel do escritório não é dele).
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/garcom$/);
  const mesa1 = page.getByTestId('table-card').filter({ hasText: 'Mesa 1' });
  await expect(mesa1).toHaveAttribute('data-state', 'free');
  await mesa1.click();
  await expect(page.getByRole('heading', { name: 'Mesa 1', level: 1 })).toBeVisible();

  // Cardápio → item com tamanho (mesmo montador do site) → volta para conferir.
  await page.getByTestId('waiter-add-items').click();
  await page.getByRole('searchbox').fill('refrigerante');
  await page.getByTestId('waiter-menu-item').filter({ hasText: '[EXEMPLO] Refrigerante' }).click();
  await page.getByRole('dialog').getByText('2 litros (exemplo)').click();
  await page.getByTestId('add-to-cart').filter({ visible: true }).click();
  await page.getByTestId('waiter-review').click();
  const draft = page.getByTestId('waiter-draft');
  await expect(draft).toContainText('[EXEMPLO] Refrigerante');
  await draft.getByRole('button', { name: /Aumentar/ }).click();
  await page.getByLabel('Observação para a cozinha (opcional)').fill('Com gelo e limão');

  await page.getByTestId('waiter-send').click();
  await expect(page.getByText(/Pedido enviado para a cozinha \(ALC-/)).toBeVisible();
  const round = page.getByTestId('waiter-round').first();
  await expect(round).toHaveAttribute('data-status', 'accepted');
  await expect(round).toContainText('2× [EXEMPLO] Refrigerante');
  await expect(round).toContainText('Com gelo e limão');
  await expect(page.getByTestId('waiter-draft')).toHaveCount(0);

  // No banco: rodada da Mesa 1, do garçom, recebida pela cozinha, com preço do servidor.
  const [row] = await sql<{ table_label: string; status: string; email: string; items: number; total: string; tab_status: string }>(
    `select o.table_label, o.status, u.email, (select sum(quantity)::int from public.order_items i where i.order_id = o.id) as items,
            o.total::text, t.status as tab_status
     from public.orders o join auth.users u on u.id = o.staff_id join public.table_tabs t on t.id = o.tab_id`,
  );
  expect(row).toMatchObject({ table_label: 'Mesa 1', status: 'accepted', email: USERS.waiter, items: 2, tab_status: 'open' });
  expect(Number(row?.total)).toBeGreaterThan(0);

  // Na grade, a mesa aparece "em preparo" com o consumo.
  await page.goto('/garcom');
  await expect(mesa1).toHaveAttribute('data-state', 'preparing');

  // Cozinha deixou pronto (a tela da cozinha vem na etapa 3): o garçom vê "Pronto" e leva à mesa.
  await sql(`update public.orders set status = 'ready' where tab_id is not null`);
  await page.reload();
  await expect(mesa1).toHaveAttribute('data-state', 'ready');
  await mesa1.click();
  await page.getByRole('button', { name: 'Levei à mesa' }).click();
  await expect(page.getByTestId('waiter-round').first()).toHaveAttribute('data-status', 'completed');

  // Cliente pede a conta: a mesa fica "conta pedida".
  await page.getByTestId('waiter-request-bill').click();
  await expect(page.getByText('Conta pedida: o caixa fecha a mesa')).toBeVisible();
  await page.goto('/garcom');
  await expect(mesa1).toHaveAttribute('data-state', 'closing');
});

test('garçom cancela a própria rodada antes do preparo; pedido em montagem é por mesa', async ({ page }) => {
  await login(page, USERS.waiter);
  await page.getByTestId('table-card').filter({ hasText: 'Mesa 2' }).click();
  await page.getByTestId('waiter-add-items').click();
  await page.getByTestId('waiter-menu-item').filter({ hasText: '[EXEMPLO] Refrigerante' }).click();
  await page.getByRole('dialog').getByText('2 litros (exemplo)').click();
  await page.getByTestId('add-to-cart').filter({ visible: true }).click();
  await page.getByTestId('waiter-review').click();
  await expect(page.getByTestId('waiter-draft')).toBeVisible();

  // A Mesa 1 não herda o pedido em montagem da Mesa 2.
  await page.goto('/garcom');
  await page.getByTestId('table-card').filter({ hasText: 'Mesa 1' }).click();
  await expect(page.getByTestId('waiter-add-items')).toBeVisible();
  await page.goto('/garcom');
  await page.getByTestId('table-card').filter({ hasText: 'Mesa 2' }).click();
  await page.getByTestId('waiter-send').click();
  await expect(page.getByText(/Pedido enviado para a cozinha/)).toBeVisible();

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Cancelar pedido' }).click();
  await expect(page.getByTestId('waiter-round').first()).toHaveAttribute('data-status', 'cancelled');
  const [row] = await sql<{ status: string }>(`select status from public.orders where tab_id is not null`);
  expect(row?.status).toBe('cancelled');
});

test('cozinha recebe o pedido do garçom na hora, prepara e o garçom vê "Pronto"', async ({ browser }) => {
  // Dois aparelhos ao mesmo tempo: o celular do garçom e a tela da cozinha.
  const options = {
    ...devices['Pixel 7'],
    baseURL: test.info().project.use.baseURL ?? `http://localhost:${process.env.E2E_PORT ?? 3100}`,
    locale: 'pt-BR',
    timezoneId: 'America/Fortaleza',
  };
  const waiterCtx = await browser.newContext(options);
  const kitchenCtx = await browser.newContext(options);
  const waiter = await waiterCtx.newPage();
  const kitchen = await kitchenCtx.newPage();
  try {
    await login(kitchen, USERS.kitchen, '/cozinha');
    // A cozinha vai direto para a tela dela, mesmo se tentar o painel.
    await kitchen.goto('/admin/pedidos');
    await expect(kitchen).toHaveURL(/\/cozinha$/);
    await expect(kitchen.getByTestId('kitchen-col-accepted')).toContainText('Nenhum pedido aqui.');

    await login(waiter, USERS.waiter);
    await waiter.getByTestId('table-card').filter({ hasText: 'Mesa 1' }).click();
    await waiter.getByTestId('waiter-add-items').click();
    await waiter.getByTestId('waiter-menu-item').filter({ hasText: '[EXEMPLO] Refrigerante' }).click();
    await waiter.getByRole('dialog').getByText('2 litros (exemplo)').click();
    await waiter.getByTestId('add-to-cart').filter({ visible: true }).click();
    await waiter.getByTestId('waiter-review').click();
    await waiter.getByLabel('Observação para a cozinha (opcional)').fill('Sem gelo');
    await waiter.getByTestId('waiter-send').click();
    await expect(waiter.getByText(/Pedido enviado para a cozinha/)).toBeVisible();

    // Sem recarregar: a cozinha confere sozinha (tempo real ou a cada 15 s).
    const card = kitchen.getByTestId('kitchen-order').filter({ hasText: 'Mesa 1' });
    await expect(card).toBeVisible({ timeout: 25_000 });
    await expect(card).toContainText('1×');
    await expect(card).toContainText('[EXEMPLO] Refrigerante');
    await expect(card).toContainText('Sem gelo');
    await expect(card).toHaveAttribute('data-status', 'accepted');

    await card.getByTestId('kitchen-advance').click();
    await expect(card).toHaveAttribute('data-status', 'preparing');
    await expect(waiter.getByTestId('waiter-round').first()).toHaveAttribute('data-status', 'preparing', { timeout: 25_000 });
    await card.getByTestId('kitchen-advance').click();
    await expect(card).toHaveAttribute('data-status', 'ready');
    await expect(waiter.getByTestId('waiter-round').first()).toHaveAttribute('data-status', 'ready', { timeout: 25_000 });

    // Entregue pela cozinha: sai da fila.
    await card.getByTestId('kitchen-advance').click();
    await expect(kitchen.getByTestId('kitchen-order').filter({ hasText: 'Mesa 1' })).toHaveCount(0);
    const [row] = await sql<{ status: string; role: string }>(
      `select o.status, (select changed_by_role::text from public.order_status_history h where h.order_id = o.id and h.to_status = 'ready') as role
       from public.orders o where o.tab_id is not null`,
    );
    expect(row).toEqual({ status: 'completed', role: 'kitchen' });
  } finally {
    await waiterCtx.close();
    await kitchenCtx.close();
  }
});

test('salão no notebook: pedido do garçom aparece na grade, sai impresso uma vez e a comanda mostra tudo', async ({ browser }) => {
  const options = {
    ...devices['Desktop Chrome'],
    viewport: { width: 1366, height: 768 },
    baseURL: test.info().project.use.baseURL ?? `http://localhost:${process.env.E2E_PORT ?? 3100}`,
    locale: 'pt-BR',
    timezoneId: 'America/Fortaleza',
  };
  const salonCtx = await browser.newContext(options);
  const waiterCtx = await browser.newContext({ ...options, ...devices['Pixel 7'] });
  // Conta as impressões (o navegador imprime numa moldura invisível) e guarda o texto do papel.
  await salonCtx.addInitScript(() => {
    window.print = () => {
      const top = window.top as Window & { __prints?: string[] };
      top.__prints = [...(top.__prints ?? []), document.body?.textContent ?? ''];
    };
  });
  const salon = await salonCtx.newPage();
  const waiter = await waiterCtx.newPage();
  const prints = () => salon.evaluate(() => (window as Window & { __prints?: string[] }).__prints ?? []);
  try {
    await login(salon, USERS.manager, '/admin/salao');
    await salon.goto('/admin/salao');
    await expect(salon.getByRole('heading', { name: 'Salão', level: 1 })).toBeVisible();
    await salon.getByTestId('auto-printer-toggle').click();
    await expect(salon.getByTestId('auto-printer')).toHaveAttribute('data-printing', 'on');

    await login(waiter, USERS.waiter);
    await waiter.getByTestId('table-card').filter({ hasText: 'Mesa 2' }).click();
    await waiter.getByTestId('waiter-add-items').click();
    await waiter.getByTestId('waiter-menu-item').filter({ hasText: '[EXEMPLO] Refrigerante' }).click();
    await waiter.getByRole('dialog').getByText('2 litros (exemplo)').click();
    await waiter.getByTestId('add-to-cart').filter({ visible: true }).click();
    await waiter.getByTestId('waiter-review').click();
    await waiter.getByLabel('Observação para a cozinha (opcional)').fill('Copo com gelo');
    await waiter.getByTestId('waiter-send').click();
    await expect(waiter.getByText(/Pedido enviado para a cozinha/)).toBeVisible();

    // Sem recarregar: a mesa muda de cor e o papel sai sozinho, uma vez.
    await expect(salon.getByTestId('table-card').filter({ hasText: 'Mesa 2' })).toHaveAttribute('data-state', 'preparing', { timeout: 25_000 });
    await expect.poll(async () => (await prints()).length, { timeout: 15_000 }).toBe(1);
    const [ticket] = await prints();
    expect(ticket).toContain('Mesa 2');
    expect(ticket).toContain('[EXEMPLO] Refrigerante');
    expect(ticket).toContain('Copo com gelo');
    expect(ticket).not.toContain('2ª VIA');

    // Recarregar a tela não imprime de novo.
    await salon.reload();
    await expect(salon.getByTestId('auto-printer')).toHaveAttribute('data-printing', 'on');
    await salon.waitForTimeout(1500);
    expect(await prints()).toHaveLength(0);

    // Comanda completa, com total e 2ª via.
    await salon.getByTestId('table-card').filter({ hasText: 'Mesa 2' }).click();
    await expect(salon.getByRole('heading', { name: 'Mesa 2', level: 1 })).toBeVisible();
    const [row] = await sql<{ total: string }>(`select total::text from public.orders where tab_id is not null`);
    await expect(salon.getByTestId('tab-total')).toContainText(Number(row?.total).toLocaleString('pt-BR', { minimumFractionDigits: 2 }));
    await expect(salon.getByTestId('tab-round')).toHaveCount(1);
    await salon.getByRole('button', { name: 'Imprimir de novo' }).click();
    await expect.poll(async () => (await prints()).length).toBe(1);
    expect((await prints())[0]).toContain('2ª VIA');
  } finally {
    await salonCtx.close();
    await waiterCtx.close();
  }
});

test('caixa fecha a conta dividida com troco, a mesa fica livre e a conta vai para o histórico', async ({ browser }) => {
  const options = {
    ...devices['Desktop Chrome'],
    viewport: { width: 1366, height: 900 },
    baseURL: test.info().project.use.baseURL ?? `http://localhost:${process.env.E2E_PORT ?? 3100}`,
    locale: 'pt-BR',
    timezoneId: 'America/Fortaleza',
  };
  const cashCtx = await browser.newContext(options);
  const waiterCtx = await browser.newContext({ ...options, ...devices['Pixel 7'] });
  await cashCtx.addInitScript(() => {
    window.print = () => {
      const top = window.top as Window & { __prints?: string[] };
      top.__prints = [...(top.__prints ?? []), document.body?.textContent ?? ''];
    };
  });
  const cash = await cashCtx.newPage();
  const waiter = await waiterCtx.newPage();
  const brl = (cents: number) => (cents / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2 });
  try {
    await login(waiter, USERS.waiter);
    await waiter.getByTestId('table-card').filter({ hasText: 'Mesa 1' }).click();
    await waiter.getByTestId('waiter-add-items').click();
    await waiter.getByTestId('waiter-menu-item').filter({ hasText: '[EXEMPLO] Refrigerante' }).click();
    await waiter.getByRole('dialog').getByText('2 litros (exemplo)').click();
    await waiter.getByTestId('add-to-cart').filter({ visible: true }).click();
    await waiter.getByTestId('waiter-review').click();
    await waiter.getByTestId('waiter-send').click();
    await expect(waiter.getByText(/Pedido enviado para a cozinha/)).toBeVisible();
    const [round] = await sql<{ total: string }>(`select total::text from public.orders where tab_id is not null`);
    const total = Math.round(Number(round?.total) * 100);

    await login(cash, USERS.attendant, '/admin/salao');
    await cash.goto('/admin/salao');
    await cash.getByTestId('table-card').filter({ hasText: 'Mesa 1' }).click();
    const panel = cash.getByTestId('close-tab');
    await expect(panel).toContainText(brl(total));
    // Pedido ainda na cozinha: não fecha até marcar como servido.
    await expect(panel.getByRole('button', { name: /Fechar conta/ })).toBeDisabled();
    await panel.getByRole('button', { name: 'Já foi servido: marcar pronto' }).click();
    await expect(panel.getByText(/ainda está na cozinha/)).toBeHidden();

    // Conferência para o cliente.
    await cash.getByRole('button', { name: 'Imprimir conta' }).click();
    await expect.poll(async () => (await cash.evaluate(() => (window as Window & { __prints?: string[] }).__prints ?? [])).length).toBe(1);

    // Divide em 2: metade no Pix, metade em dinheiro com troco.
    await panel.getByRole('button', { name: 'Dividir', exact: true }).click();
    await expect(panel.getByTestId('payment-line')).toHaveCount(2);
    const second = panel.getByTestId('payment-line').nth(1);
    await second.getByText('Dinheiro', { exact: true }).click();
    const half = total - Math.ceil(total / 2);
    await second.getByLabel('Cliente entregou').fill(brl(half + 1000));
    await expect(second.getByTestId('change')).toContainText('10,00');
    await expect(panel.getByTestId('remaining')).toContainText('0,00');
    await panel.getByRole('button', { name: /Fechar conta/ }).click();

    await cash.waitForURL(/\/admin\/salao\/contas\/[0-9a-f-]+\?fechada=1/);
    await expect(cash.getByText('Conta fechada. Mesa 1 está livre.')).toBeVisible();
    await expect(cash.getByRole('complementary', { name: 'Pagamento' }).getByText('Troco')).toBeVisible();
    const [tab] = await sql<{ status: string; total: string; change_given: string; pays: string }>(
      `select t.status, t.total::text, t.change_given::text, (select count(*) from public.tab_payments p where p.tab_id = t.id)::text as pays from public.table_tabs t`,
    );
    expect(tab).toEqual({ status: 'closed', total: (total / 100).toFixed(2), change_given: '10.00', pays: '2' });

    await cash.evaluate(() => {
      (window as Window & { __prints?: string[] }).__prints = [];
    });
    await cash.getByRole('button', { name: 'Imprimir recibo' }).click();
    await expect.poll(async () => (await cash.evaluate(() => (window as Window & { __prints?: string[] }).__prints ?? [])).length).toBe(1);
    const [receipt] = await cash.evaluate(() => (window as Window & { __prints?: string[] }).__prints ?? []);
    expect(receipt).toContain('CONTA PAGA');
    expect(receipt).toContain('TROCO');

    // Mesa livre de novo e conta no histórico do dia.
    await cash.goto('/admin/salao');
    await expect(cash.getByTestId('table-card').filter({ hasText: 'Mesa 1' })).toHaveAttribute('data-state', 'free');
    await cash.goto('/admin/salao/contas');
    await expect(cash.getByTestId('history-row')).toHaveCount(1);
    await expect(cash.getByTestId('history-total')).toContainText(brl(total));
  } finally {
    await cashCtx.close();
    await waiterCtx.close();
  }
});

test('ícone na tela inicial: garçom e cozinha abrem direto na tela deles; o site abre o cardápio', async ({ page, request }) => {
  for (const [email, path, name] of [
    [USERS.waiter, '/garcom', 'Garçom Alcinão'],
    [USERS.kitchen, '/cozinha', 'Cozinha Alcinão'],
  ] as const) {
    await page.context().clearCookies();
    await login(page, email, path);
    await page.goto(path);
    const href = await page.locator('link[rel="manifest"]').getAttribute('href');
    expect(href).toBe(`/apps${path}.webmanifest`);
    // O navegador busca o manifesto sem a sessão: precisa abrir mesmo sem login.
    const res = await request.get(href as string, { maxRedirects: 0 });
    expect(res.status()).toBe(200);
    expect(await res.json()).toMatchObject({ id: path, start_url: path, name, display: 'standalone' });
  }
  await page.goto('/');
  expect(await page.locator('link[rel="manifest"]').getAttribute('href')).toBe('/manifest.webmanifest');
});
