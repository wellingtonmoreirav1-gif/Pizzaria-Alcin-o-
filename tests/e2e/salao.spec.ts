import { expect, test, type Page } from '@playwright/test';
import { openAllDay, sql } from './db';
import { PASSWORD, USERS } from './global-setup';

/** Salão, etapa 2 (garçom no celular): mesa → cardápio → conferir → enviar → acompanhar. */
async function login(page: Page, email: string) {
  await page.goto('/admin/login?next=/garcom');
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
