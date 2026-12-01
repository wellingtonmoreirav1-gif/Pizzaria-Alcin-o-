import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openAllDay, sql } from './db';
import { addDrink, addHalfAndHalfPizza, clearClientState, fillAddress, fillCustomer } from './helpers';

test.beforeEach(async ({ page }) => {
  await openAllDay();
  await clearClientState(page);
});

test('página inicial: capa, todas as categorias (sem o cardápio inteiro), promoção e comentários', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/Pizzaria Alcinão — pizzaria e churrascaria em/i);
  // Capa centralizada: logo e, sem foto principal cadastrada, o personagem logo abaixo.
  const hero = page.getByTestId('hero');
  await expect(hero).toHaveAttribute('data-ready', 'true');
  const logo = await hero.getByRole('img', { name: 'Pizzaria Alcinão' }).boundingBox();
  const character = await hero.locator('img[src*="personagem"]').boundingBox();
  expect(character!.y).toBeGreaterThan(logo!.y + logo!.height);
  await expect(hero.getByRole('link', { name: /Pedir agora/ })).toBeVisible();
  await expect(hero.getByRole('link', { name: 'Falar no WhatsApp' })).toHaveAttribute('href', /wa\.me\/\d+/);
  await expect(page.getByRole('heading', { name: 'Peça agora pelo WhatsApp' })).toBeVisible();
  await expect(page.getByTestId('store-status').first()).toContainText('Aberto');
  await expect(page.getByRole('heading', { name: /Destaque da semana:\s*X Frango Assado/ })).toBeVisible();
  // Todas as categorias, sem os produtos (o cardápio completo fica em /cardapio).
  const cardapio = page.locator('#cardapio');
  await expect(cardapio.getByRole('heading', { name: 'O que você quer hoje?' })).toBeVisible();
  const categorias = cardapio.getByRole('navigation', { name: 'Categorias do cardápio' });
  for (const name of ['Pizzas tradicionais', 'Pizzas especiais', 'Lanches tradicionais', 'Petiscos', 'Pratos da casa', 'Lasanhas']) {
    await expect(categorias.getByRole('link', { name, exact: true })).toBeVisible();
  }
  // Nas categorias não há cartões de produto (a faixa de Promoções, mais abaixo, mostra os produtos em oferta).
  await expect(cardapio.getByTestId('product-card')).toHaveCount(0);
  // Bebidas ficam no carrinho; bordas e molhos não se pedem sozinhos.
  await expect(cardapio).not.toContainText('Bebidas');
  await expect(cardapio).not.toContainText('Bordas recheadas');
  await expect(cardapio.getByRole('link', { name: 'Abrir o cardápio completo' })).toHaveAttribute('href', '/cardapio');
  // "Bom saber" (entrega, rodízio; o dia de folga vem do horário cadastrado) e os comentários.
  const fechamento = page.getByRole('region', { name: 'Bom saber' });
  await expect(fechamento).toContainText('Fazemos entrega');
  await expect(fechamento).toContainText('Rodízio de churrasco');
  await expect(fechamento).toContainText('A partir de R$ 49,90. Presencial, no restaurante.');
  await expect(fechamento).not.toContainText('Fechamos');
  await expect(page.getByRole('region', { name: 'O que dizem do Alcinão' })).toBeVisible();
  // "Pedir agora" desce até as categorias; a categoria leva ao tamanho e depois ao sabor.
  await hero.getByRole('link', { name: /Pedir agora/ }).click();
  await expect(page).toHaveURL(/#cardapio$/);
  await expect(cardapio.getByRole('heading', { name: 'O que você quer hoje?' })).toBeInViewport();
  await categorias.getByRole('link', { name: 'Pizzas tradicionais', exact: true }).click();
  await expect(page).toHaveURL(/\/pizzas\?tipo=pizzas-tradicionais/);
  await expect(page.getByRole('heading', { name: 'Qual tamanho?' })).toBeVisible();
  // Pratos da casa não têm tamanho: as opções aparecem direto.
  await page.goto('/');
  await page.locator('#cardapio').getByRole('link', { name: 'Pratos da casa', exact: true }).click();
  await expect(page).toHaveURL(/\/pratos\?tipo=pratos-da-casa/);
  await expect(page.getByRole('heading', { name: 'O que vai ser?' })).toBeVisible();
});

test('comentários: sem login pede para entrar; logado envia e aguarda a aprovação da equipe', async ({ page }) => {
  await page.goto('/');
  const secao = page.getByRole('region', { name: 'O que dizem do Alcinão' });
  await secao.getByLabel('Seu comentário sobre o Alcinão').click();
  await expect(secao.getByRole('link', { name: /Entrar para comentar/ })).toHaveAttribute('href', '/conta');
  // Sem login, a API também recusa.
  const semLogin = await page.request.post('/api/reviews', { data: { authorName: 'Ana', rating: 5, comment: 'Muito bom!' } });
  expect(semLogin.status()).toBe(401);

  const email = `comenta-${Date.now()}@alcinao.test`;
  await page.goto('/conta');
  await page.waitForLoadState('networkidle');
  await page.getByRole('tab', { name: 'Criar conta' }).click();
  await page.getByLabel('Nome').fill('Rita Comenta');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill('senha-forte-123');
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(page.getByRole('heading', { name: 'Olá, Rita!' })).toBeVisible();

  await page.goto('/');
  const caixa = page.getByRole('region', { name: 'O que dizem do Alcinão' });
  await caixa.getByLabel('Seu comentário sobre o Alcinão').fill('Pizza chegou quentinha e muito saborosa!');
  await expect(caixa.getByLabel('Como quer aparecer')).toHaveValue('Rita');
  await caixa.getByRole('radio', { name: '4 estrelas' }).check({ force: true });
  await caixa.getByRole('button', { name: 'Comentar' }).click();
  await expect(caixa.getByRole('status')).toContainText('depois que a equipe aprovar');
  const [review] = await sql<{ status: string; rating: number; is_verified: boolean; author_name: string }>(
    'select r.status, r.rating, r.is_verified, r.author_name from public.reviews r join auth.users u on u.id = r.customer_id where u.email = $1',
    [email],
  );
  expect(review).toEqual({ status: 'pending', rating: 4, is_verified: false, author_name: 'Rita' });
  // Um comentário por dia.
  const deNovo = await page.request.post('/api/reviews', { data: { authorName: 'Rita', rating: 5, comment: 'Outro comentário!' } });
  expect(deNovo.status()).toBe(429);
});

test('destaque da semana abre o lanche para pedir', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('hero')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  const weekly = page.locator('#em-alta');
  // Vídeo em loop, sem som, que só começa perto da tela.
  await weekly.scrollIntoViewIfNeeded();
  const video = weekly.getByTestId('weekly-video');
  await expect(video).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  expect(await video.evaluate((v: HTMLVideoElement) => v.muted && v.loop && !v.paused)).toBe(true);
  await weekly.getByRole('link', { name: /Pedir agora/ }).click();
  await expect(page.getByRole('dialog', { name: 'X-Frango' })).toBeVisible();
});

test('tema: o botão alterna entre escuro (padrão) e claro, a escolha fica salva e o claro passa no axe', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('hero')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-tema', 'escuro');
  const toggle = page.getByTestId('theme-toggle');
  await expect(toggle).toHaveAccessibleName('Mudar para o tema claro');
  await toggle.click();
  await expect(html).toHaveAttribute('data-tema', 'claro');
  await expect(toggle).toHaveAccessibleName('Mudar para o tema escuro');
  // A escolha fica no aparelho e vale já ao abrir a página (sem piscar o tema escuro).
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(html).toHaveAttribute('data-tema', 'claro');
  await expect(page.locator('.theme-dark')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  await toggle.click();
  await expect(html).toHaveAttribute('data-tema', 'escuro');
});

test('Pedir pizzas: passo a passo tipo → tamanho → sabor', async ({ page }) => {
  await page.goto('/pizzas');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { level: 1, name: 'Pizzas' })).toBeVisible();
  // 1) Tipo
  await expect(page.getByRole('heading', { name: 'Qual tipo você quer?' })).toBeVisible();
  for (const name of ['Pizzas tradicionais', 'Pizzas especiais', 'Pizzas premium', 'Pizzas doces']) {
    await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible();
  }
  await expect(page.getByText('Passo 1 de 3').filter({ visible: true })).toBeVisible();
  await page.getByRole('button', { name: /Pizzas tradicionais/ }).click();
  // 2) Tamanho, do maior para o menor
  await expect(page.getByRole('heading', { name: 'Qual tamanho?' })).toBeVisible();
  const sizes = await page.getByTestId('easy-order').getByRole('listitem').allTextContents();
  expect(sizes.map((t) => t.match(/\(([A-Z]+)\)/)?.[1])).toEqual(['F', 'GG', 'G', 'M', 'P']);
  await page.getByRole('button', { name: /Grande \(G\)/ }).click();
  // 3) Sabor: nome, do que é feito e preço
  await expect(page.getByRole('heading', { name: 'Qual sabor?' })).toBeVisible();
  const calabresa = page.getByRole('button', { name: /Pizza Calabresa/ });
  await expect(calabresa).toContainText('Molho, calabresa e orégano.');
  await expect(calabresa).toContainText('R$ 55,00');
  await calabresa.click();
  await page.getByTestId('easy-add').click();
  await expect(page.getByText('Adicionado ao carrinho: Pizza Calabresa')).toBeVisible();
  // O voltar do celular volta um passo.
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Qual tamanho?' })).toBeVisible();
});

test('metadinha: 2 sabores na G, vale o preço do mais caro', async ({ page }) => {
  await page.goto('/pizzas?tipo=pizzas-tradicionais&tamanho=G');
  await page.getByRole('button', { name: /Pizza Calabresa/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Pizza Calabresa' });
  await expect(sheet.getByRole('button', { name: /1 sabor/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(sheet).toContainText('R$ 55,00');
  await sheet.getByTestId('half-two').click();
  await expect(sheet).toContainText('A outra metade vai ser de quê?');
  // Pode misturar tipos: a especial (R$ 55,00 na G) aparece junto das tradicionais.
  await sheet
    .getByTestId('half-option')
    .filter({ hasText: /^Frango com Catupiry/ })
    .click();
  await expect(sheet.getByTestId('half-chosen')).toContainText('½ Calabresa + ½ Frango com Catupiry');
  await expect(sheet).toContainText('R$ 55,00');
  await sheet.getByTestId('easy-add').click();
  await expect(page.getByText('Adicionado ao carrinho: Pizza ½ Calabresa + ½ Frango com Catupiry')).toBeVisible();
  // O servidor confere o preço do carrinho (R$ 55,00, sem erro).
  await page.goto('/carrinho');
  const lines = page.locator('#conteudo').getByTestId('cart-lines');
  await expect(lines).toContainText('Pizza ½ Calabresa + ½ Frango com Catupiry');
  await expect(lines).toContainText('Metade/metade · vale o preço do sabor mais caro');
  await expect(lines.getByTestId('line-subtotal')).toHaveText('R$ 55,00');
  await expect(lines.getByRole('alert')).toHaveCount(0);
  // Na P não tem metade/metade.
  await page.goto('/pizzas?tipo=pizzas-tradicionais&tamanho=P');
  await page.getByRole('button', { name: /Pizza Calabresa/ }).click();
  await expect(page.getByRole('dialog', { name: 'Pizza Calabresa' })).toContainText('nos tamanhos G, GG, F');
  await expect(page.getByTestId('half-two')).toHaveCount(0);
});

test('Pedir pratos reúne pratos da casa e lasanhas (lasanha tem tamanho)', async ({ page }) => {
  await page.goto('/pratos');
  await expect(page.getByRole('button', { name: /Pratos da casa/ })).toBeVisible();
  await page.getByRole('button', { name: /Lasanhas/ }).click();
  await expect(page.getByRole('heading', { name: 'Qual tamanho?' })).toBeVisible();
  await page.goBack();
  await page.getByRole('button', { name: /Pratos da casa/ }).click();
  // Pratos da casa não têm tamanho: vai direto para a lista.
  await expect(page.getByRole('button', { name: /Picanha na Chapa/ })).toContainText('R$ 70,00');
});

test('história da Alcinão: vídeo com capa, carrossel e Instagram', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('hero')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  const story = page.locator('#historia');
  await story.scrollIntoViewIfNeeded();
  await expect(story.getByText('No início, a Alcinão era um restaurante de sucesso.')).toBeVisible();
  await expect(story.getByRole('button', { name: /Assistir ao vídeo: Das cinzas à inauguração/ })).toBeVisible();
  await expect(story.getByText('Então nos reerguemos.')).toBeVisible();
  const carousel = story.getByRole('region', { name: 'Vídeos da Alcinão' });
  await carousel.scrollIntoViewIfNeeded();
  await expect(carousel.locator('video[controls]')).toHaveAttribute('src', '/historia/video-2.mp4');
  await carousel.getByRole('button', { name: 'Próximo vídeo' }).click();
  await expect(carousel.locator('video[controls]')).toHaveAttribute('src', '/historia/video-3.mp4');
  await expect(story.getByRole('link', { name: /Seguir @pizzariaalcinao no Instagram/ })).toHaveAttribute('href', 'https://www.instagram.com/pizzariaalcinao/');
});

test('busca e filtros do cardápio funcionam (bebidas ficam fora do cardápio)', async ({ page }) => {
  await page.goto('/cardapio');
  const search = page.getByRole('searchbox', { name: 'Buscar no cardápio' });
  await search.fill('picanha');
  await expect(page.getByTestId('product-card').filter({ hasText: 'Picanha na Chapa' })).toHaveCount(1);
  await expect(page.getByTestId('product-card').filter({ hasText: 'Pizza Muçarela' })).toHaveCount(0);
  // Bebidas não aparecem no cardápio (nem na busca): são oferecidas no carrinho.
  await search.fill('refrigerante');
  await expect(page.getByTestId('product-card')).toHaveCount(0);
  await search.fill('');
  await expect(page.getByRole('button', { name: 'Bebidas', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Pizzas tradicionais', exact: true }).click();
  await expect(page).toHaveURL(/categoria=pizzas-tradicionais/);
});

test('depois de adicionar um lanche, sugere uma bebida; o carrinho também oferece', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('hero')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
  await page
    .locator('#em-alta')
    .getByRole('link', { name: /Pedir agora/ })
    .click();
  const dialog = page.getByRole('dialog', { name: 'X-Frango' });
  await dialog.getByTestId('add-to-cart').click();
  const nudge = page.getByTestId('drink-nudge');
  await expect(nudge).toContainText('Vai uma bebida gelada?');
  await expect(nudge).toContainText('Refrigerante');
  await nudge.getByRole('button', { name: 'Agora não' }).click();
  await expect(nudge).toHaveCount(0);
  await page
    .getByRole('button', { name: /carrinho/i })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: 'Seu carrinho' })).toContainText('Vai uma bebida gelada?');
});

test('montagem da pizza aplica regras de sabores, borda e preço', async ({ page }) => {
  await page.goto('/produto/exemplo-pizza');
  await page.waitForLoadState('networkidle');
  await expect(page.getByTestId('add-to-cart').filter({ visible: true })).toBeVisible();
  // Com vários tamanhos, nenhum vem pré-selecionado. Na pequena só cabe 1 sabor e o doce não é oferecido.
  await page.getByText('Pequena (exemplo)').click();
  await page.getByText('Sabor exemplo A', { exact: true }).click();
  await expect(page.getByText('Indisponível neste tamanho')).toBeVisible();
  await expect(page.getByTestId('add-to-cart')).toContainText('R$ 30,00');
  // Na grande: até 2 sabores, sem misturar doce com salgada; vale o mais caro.
  await page.getByText('Grande (exemplo)').click();
  await page.getByText('Sabor exemplo B (especial)').click();
  await expect(page.getByText('Não combina com o sabor escolhido')).toBeVisible();
  await expect(page.getByTestId('add-to-cart')).toContainText('R$ 60,00');
  await page.getByText('Borda exemplo').click();
  await page.getByText('Adicional exemplo').click();
  await expect(page.getByTestId('add-to-cart')).toContainText('R$ 73,00');
  await expect(page.getByRole('img', { name: /Pizza com Sabor exemplo A, Sabor exemplo B/ })).toBeVisible();
  await page.getByTestId('add-to-cart').click();
  await expect(page.getByLabel('Seu carrinho').getByTestId('cart-lines')).toContainText('1/2 Sabor exemplo A');
});

test('carrinho altera quantidade, remove e persiste após recarregar', async ({ page }) => {
  await addDrink(page);
  await addHalfAndHalfPizza(page);
  await page.goto('/carrinho');
  await expect(page.getByText('Total dos itens', { exact: true })).toBeVisible();
  // Promoção ativa do refrigerante 2L: R$ 12,00.
  await expect(page.locator('aside')).toContainText('R$ 81,00');
  await page.getByRole('button', { name: 'Aumentar quantidade' }).first().click();
  await expect(page.locator('aside')).toContainText('R$ 93,00');
  await page.reload();
  await expect(page.locator('aside')).toContainText('R$ 93,00');
  await page.getByRole('button', { name: /Remover \[EXEMPLO\] Refrigerante/ }).click();
  await expect(page.locator('aside')).toContainText('R$ 69,00');
});

test('checkout de entrega com GPS registra o pedido e gera mensagem do WhatsApp', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await context.setGeolocation({ latitude: -6.4871, longitude: -37.4512, accuracy: 25 });
  await addHalfAndHalfPizza(page);
  await page.goto('/checkout');
  await page.waitForLoadState('networkidle');
  await page.getByText('Entrega', { exact: true }).click();
  await page.getByTestId('next-step').click();
  await fillCustomer(page);
  await page.getByTestId('next-step').click();
  await fillAddress(page);
  await page.getByRole('button', { name: 'Usar minha localização atual' }).click();
  await expect(page.getByTestId('map-picker')).toBeVisible();
  await expect(page.getByText(/precisão aproximada de 25 m/)).toBeVisible();
  // Ajuste manual do marcador tocando no mapa.
  await page.getByTestId('map-picker').click({ position: { x: 60, y: 60 } });
  await expect(page.getByText('Ponto marcado. Toque no mapa')).toBeVisible();
  await page.getByTestId('next-step').click();
  await page.getByText('Dinheiro').click();
  await page.getByText('Preciso de troco').click();
  await page.getByLabel('Troco para quanto?').fill('100,00');
  await page.getByTestId('next-step').click();
  await expect(page.getByText('Total dos itens', { exact: true })).toBeVisible();
  await expect(page.locator('aside')).toContainText('A confirmar');
  await page.getByText('Confirmo que os itens').click();
  await page.getByTestId('submit-order').click();

  await expect(page).toHaveURL(/\/pedido\/ALC-[0-9A-Z]{6}\?t=.+&novo=1/);
  await expect(page.getByRole('heading', { name: 'Falta só enviar no WhatsApp!' })).toBeVisible();
  await expect(page.getByText(/não é enviada automaticamente/)).toBeVisible();
  const code = /ALC-[0-9A-Z]{6}/.exec(page.url())?.[0] as string;
  const href = await page.getByTestId('open-whatsapp').getAttribute('href');
  expect(href).toMatch(/^https:\/\/wa\.me\/5583999216691\?text=/);
  const text = decodeURIComponent(new URL(href as string).searchParams.get('text') ?? '');
  expect(text).toContain(`*Pedido: #${code}*`);
  expect(text).toContain('*MODALIDADE: ENTREGA*');
  expect(text).toContain('Taxa de entrega: A confirmar');
  expect(text).toContain('*Total: A confirmar*');
  expect(text).toContain('Troco para: R$ 100,00');
  expect(text).toContain('Localização: https://www.google.com/maps?q=');

  const [order] = await sql<{
    status: string;
    total: string;
    delivery_fee_status: string;
    latitude: string | null;
    location_source: string;
    customer_phone: string;
  }>('select status, total, delivery_fee_status, latitude, location_source, customer_phone from public.orders where code = $1', [code]);
  expect(order).toMatchObject({
    status: 'registered',
    total: '69.00',
    delivery_fee_status: 'pending',
    location_source: 'map_pin',
    customer_phone: '83988887777',
  });
  expect(order?.latitude).not.toBeNull();

  // O carrinho foi limpo e o clique no WhatsApp é registrado (sem afirmar que a mensagem foi enviada).
  await page
    .getByTestId('open-whatsapp')
    .click({ modifiers: [] })
    .catch(() => undefined);
  await expect.poll(async () => (await sql('select whatsapp_opened_at from public.orders where code = $1', [code]))[0]?.whatsapp_opened_at).not.toBeNull();
});

test('GPS negado: o pedido segue com o endereço digitado', async ({ page }) => {
  // Simula o cliente recusando a permissão de localização no navegador.
  await page.addInitScript(() => {
    navigator.geolocation.getCurrentPosition = (_ok, fail) =>
      fail?.({ code: 1, message: 'denied', PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 } as GeolocationPositionError);
  });
  await addDrink(page);
  await page.goto('/checkout');
  await page.waitForLoadState('networkidle');
  await page.getByText('Entrega', { exact: true }).click();
  await page.getByTestId('next-step').click();
  await fillCustomer(page, 'João Sem GPS', '83977776666');
  await page.getByTestId('next-step').click();
  await fillAddress(page);
  await page.getByRole('button', { name: 'Usar minha localização atual' }).click();
  await expect(page.getByText(/não autorizou a localização|Não foi possível obter/)).toBeVisible();
  await page.getByTestId('next-step').click();
  await page.getByText('Pix').click();
  await page.getByTestId('next-step').click();
  await page.getByText('Confirmo que os itens').click();
  await page.getByTestId('submit-order').click();
  await expect(page).toHaveURL(/\/pedido\/ALC-/);
  const rows = await sql<{ latitude: string | null }>(`select latitude from public.orders where customer_name = 'João Sem GPS'`);
  expect(rows).toEqual([{ latitude: null }]);
});

test('retirada: total é final e mensagem não traz endereço; copiar mensagem funciona', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await addDrink(page);
  await page.goto('/checkout');
  await page.waitForLoadState('networkidle');
  await page.getByText('Retirada no local').click();
  await page.getByTestId('next-step').click();
  await fillCustomer(page, 'Ana Retirada', '83966665555');
  await page.getByTestId('next-step').click();
  await expect(page.getByText('Pagamento na entrega')).toHaveCount(0);
  await page.getByText('Cartão de débito').click();
  await page.getByTestId('next-step').click();
  await page.getByText('Confirmo que os itens').click();
  await page.getByTestId('submit-order').click();
  await expect(page).toHaveURL(/\/pedido\/ALC-/);
  await expect(page.getByTestId('order-total')).toHaveText('R$ 12,00');
  await page.getByTestId('copy-message').click();
  await expect(page.getByText('Mensagem copiada!')).toBeVisible();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('*MODALIDADE: RETIRADA NO LOCAL*');
  expect(clip).not.toContain('Endereço');
  expect(clip).toContain('*Total: R$ 12,00*');
});

test('cliques repetidos não duplicam o pedido', async ({ page }) => {
  await addDrink(page);
  await page.goto('/checkout');
  await page.waitForLoadState('networkidle');
  await page.getByText('Retirada no local').click();
  await page.getByTestId('next-step').click();
  await fillCustomer(page, 'Duplo Clique', '83955554444');
  await page.getByTestId('next-step').click();
  await page.getByText('Pix').click();
  await page.getByTestId('next-step').click();
  await page.getByText('Confirmo que os itens').click();
  await page.getByTestId('submit-order').dblclick();
  await expect(page).toHaveURL(/\/pedido\/ALC-/);
  const rows = await sql(`select id from public.orders where customer_name = 'Duplo Clique'`);
  expect(rows).toHaveLength(1);
});

test('loja fechada: aviso no site e servidor recusa o pedido sem perder o carrinho', async ({ page, request }) => {
  await addDrink(page);
  await sql(`update public.business_settings set accepting_orders = false, pause_message = 'Pausa para manutenção'`);
  await page.goto('/checkout');
  await page.waitForLoadState('networkidle');
  // Na finalização, o aviso fica na própria página (a faixa do topo some para não repetir).
  await expect(page.getByText('Não estamos recebendo pedidos agora').first()).toBeVisible();
  await expect(page.getByText('Pausa para manutenção').first()).toBeVisible();
  await expect(page.locator('[data-closed-banner]')).toBeHidden();
  const res = await request.post('/api/orders', {
    headers: { 'content-type': 'application/json' },
    data: {
      idempotencyKey: crypto.randomUUID(),
      fulfillment: 'pickup',
      customer: { name: 'Fora', phone: '83944443333' },
      payment: { method: 'pix' },
      items: [{ productId: '00000000-0000-4000-8000-000000000005', variantId: null, options: {}, quantity: 1 }],
      expectedItemsTotalCents: 1200,
      confirmed: true,
    },
  });
  expect(res.status()).toBe(409);
  expect((await res.json()).code).toBe('STORE_CLOSED');
  await page.goto('/carrinho');
  await expect(page.locator('#conteudo').getByTestId('cart-lines')).toContainText('Refrigerante');
});

test('servidor recalcula preços e ignora valores do navegador', async ({ request }) => {
  const base = {
    fulfillment: 'pickup',
    customer: { name: 'Hacker', phone: '83933332222' },
    payment: { method: 'pix' },
    items: [{ productId: '00000000-0000-4000-8000-000000000005', variantId: null, options: {}, quantity: 2, unitPrice: 1 }],
    confirmed: true,
  };
  const wrong = await request.post('/api/orders', { data: { ...base, idempotencyKey: crypto.randomUUID(), expectedItemsTotalCents: 2 } });
  expect(wrong.status()).toBe(409);
  expect((await wrong.json()).code).toBe('PRICE_CHANGED');
  const ok = await request.post('/api/orders', { data: { ...base, idempotencyKey: crypto.randomUUID(), expectedItemsTotalCents: 2400 } });
  expect(ok.status()).toBe(201);
  const body = await ok.json();
  const [order] = await sql<{ total: string }>('select total from public.orders where code = $1', [body.code]);
  expect(order?.total).toBe('24.00');
  // Mesmo código com token errado não abre o pedido.
  const page = await request.get(`/pedido/${body.code}?t=token-invalido-123`);
  expect(await page.text()).toContain('Pedido não encontrado');
});

test('almoço encerrado bloqueia itens do almoço', async ({ request }) => {
  await sql(`update public.business_settings set lunch_closed_on = (now() at time zone 'America/Fortaleza')::date`);
  const res = await request.post('/api/orders', {
    data: {
      idempotencyKey: crypto.randomUUID(),
      fulfillment: 'pickup',
      customer: { name: 'Almoço', phone: '83922221111' },
      payment: { method: 'pix' },
      items: [{ productId: '00000000-0000-4000-8000-000000000003', variantId: null, options: { '00000000-0000-4000-8000-000000000024': [] }, quantity: 1 }],
      expectedItemsTotalCents: 2200,
      confirmed: true,
    },
  });
  expect(res.status()).toBe(422);
  const data = await res.json();
  expect(JSON.stringify(data.items)).toMatch(/almoço|Acompanhamentos/);
});

test('layout móvel sem rolagem horizontal', async ({ page }) => {
  for (const path of ['/', '/cardapio', '/produto/exemplo-pizza', '/checkout', '/conta']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - (window.visualViewport?.width ?? window.innerWidth));
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
});

test('acessibilidade essencial (axe) sem violações graves', async ({ page }) => {
  for (const path of ['/', '/cardapio', '/produto/exemplo-pizza', '/checkout']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
    expect(
      serious.map(
        (v) =>
          `${path}: ${v.id} — ${v.nodes
            .slice(0, 3)
            .map((n) => `${n.target.join(' ')} ${n.failureSummary ?? ''}`)
            .join(' | ')}`,
      ),
    ).toEqual([]);
  }
});

test('falha de rede ou do servidor no envio: mensagem clara e carrinho preservado, sem duplicar', async ({ page }) => {
  await addDrink(page);
  await page.goto('/checkout');
  await page.waitForLoadState('networkidle');
  await page.getByText('Retirada no local').click();
  await page.getByTestId('next-step').click();
  await fillCustomer(page, 'Rede Instavel', '83911110000');
  await page.getByTestId('next-step').click();
  await page.getByText('Pix').click();
  await page.getByTestId('next-step').click();
  await page.getByText('Confirmo que os itens').click();

  // 1) Sem conexão.
  await page.route('**/api/orders', (route) => route.abort('internetdisconnected'));
  await page.getByTestId('submit-order').click();
  await expect(page.getByText('Sem conexão')).toBeVisible();
  // 2) Banco indisponível (resposta 503 do servidor).
  await page.unroute('**/api/orders');
  await page.route('**/api/orders', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: false,
        code: 'ORDER_NOT_SAVED',
        message: 'Não conseguimos registrar seu pedido agora. Seu carrinho foi mantido; tente novamente.',
      }),
    }),
  );
  await page.getByTestId('submit-order').click();
  await expect(page.getByText('Não conseguimos registrar seu pedido agora.')).toBeVisible();
  await expect(page.locator('#conteudo').getByTestId('cart-lines')).toContainText('Refrigerante');
  // 3) Conexão volta: o mesmo pedido é enviado uma única vez.
  await page.unroute('**/api/orders');
  await expect(page.getByTestId('submit-order')).toBeEnabled();
  const response = page.waitForResponse('**/api/orders');
  await page.getByTestId('submit-order').click();
  expect((await response).status()).toBe(201);
  await expect(page).toHaveURL(/\/pedido\/ALC-/);
  expect(await sql(`select id from public.orders where customer_name = 'Rede Instavel'`)).toHaveLength(1);
});
