import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { openAllDay, sql } from './db';
import { addDrink, addHalfAndHalfPizza, clearClientState, fillAddress, fillCustomer } from './helpers';

test.beforeEach(async ({ page }) => {
  await openAllDay();
  await clearClientState(page);
});

test('página inicial: carrossel, atalhos, produtos cedo, feed, categorias e fechamento', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/Pizzaria Alcinão — pizzaria e churrascaria em/i);
  // Cabeçalho com a logo oficial completa (letreiro + personagem).
  await expect(page.locator('header').getByRole('img', { name: 'Pizzaria Alcinão' })).toHaveAttribute('src', /logo-alcinao-completa/);
  // Carrossel: sem banner cadastrado no painel, mostra o banner da marca (logo oficial) que leva ao cardápio.
  const carousel = page.getByTestId('hero-carousel');
  await expect(carousel).toHaveAttribute('data-ready', 'true');
  await expect(carousel).toHaveAttribute('aria-roledescription', 'carrossel');
  await expect(carousel.getByRole('img', { name: 'Pizzaria Alcinão' })).toBeVisible();
  await expect(carousel.getByRole('link').first()).toHaveAttribute('href', '/cardapio');
  // Atalhos com ícones, na ordem pedida pelo dono.
  const atalhosTopo = page.getByRole('navigation', { name: 'Categorias do cardápio' });
  await expect(atalhosTopo.getByRole('link')).toHaveText(['Pizzas', 'Lanches', 'Petiscos da casa', 'Pratos', 'Bebidas', 'Promoções', 'Mais vendidos']);
  await expect(atalhosTopo.getByRole('link', { name: 'Bebidas' })).toHaveAttribute('href', '/cardapio?categoria=bebidas');
  // Navegação de baixo, como num app (perfil de celular).
  const appNav = page.getByRole('navigation', { name: 'Navegação do aplicativo' });
  for (const name of ['Início', 'Cardápio', 'Favoritos', 'Pedidos']) await expect(appNav.getByRole('link', { name })).toBeVisible();
  await expect(appNav.getByRole('button', { name: /Abrir carrinho/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Peça agora pelo WhatsApp' })).toBeVisible();
  await expect(page.getByTestId('store-status').first()).toContainText('Aberto');
  // Produto cedo: os destaques vêm logo depois dos atalhos, antes do feed e das faixas de categoria.
  const destaques = page.locator('#mais-vendidos');
  await expect(destaques.getByTestId('product-card').first()).toBeVisible();
  // Faixas por categoria (foto do painel; sem foto, cartão compacto com o nome e quantas opções).
  const faixas = page.getByTestId('category-bands');
  await expect(faixas.getByRole('link', { name: /^Pizzas/ })).toHaveAttribute('href', '/pizzas');
  await expect(faixas.getByRole('link', { name: /^Bebidas/ })).toHaveAttribute('href', '/cardapio?categoria=bebidas');
  const ordem = await Promise.all([destaques, page.getByTestId('feed'), faixas].map(async (l) => (await l.boundingBox())?.y ?? 0));
  expect(ordem).toEqual([...ordem].sort((a, b) => a - b));
  // Feed de 3 fotos no lugar do antigo "Destaque da semana" (sem fotos no painel, as fotos da casa).
  const feed = page.getByTestId('feed');
  await expect(feed.getByRole('listitem')).toHaveCount(3);
  await expect(feed).toContainText('X Frango Assado');
  // O cardápio completo fica em /cardapio (atalhos e menu): a página inicial não repete os catálogos.
  await expect(page.getByRole('heading', { name: 'O que você quer hoje?' })).toHaveCount(0);
  await expect(page.getByTestId('home-catalog')).toHaveCount(0);
  // Fim da página: história → "Bom saber" (entrega, rodízio, fechado às terças) → WhatsApp.
  const fechamento = page.getByRole('region', { name: 'Bom saber' });
  await expect(fechamento).toContainText('Fazemos entrega');
  await expect(fechamento).toContainText('Rodízio de churrasco');
  await expect(fechamento).toContainText('A partir de R$ 49,90. Presencial, no restaurante.');
  // O dia de folga vem do horário cadastrado: com todos os dias abertos, não aparece.
  await expect(fechamento).not.toContainText('Fechamos');
  // O atalho "Pizzas" leva ao pedido passo a passo das pizzas.
  await atalhosTopo.getByRole('link', { name: 'Pizzas' }).click();
  await expect(page).toHaveURL(/\/pizzas$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Pizzas' })).toBeVisible();
  // No cardápio completo, o "+" do cartão abre o produto.
  await page.goto('/cardapio');
  await page.getByRole('button', { name: 'Escolher opções de Pizza Calabresa', exact: true }).first().click();
  await expect(page.getByRole('dialog', { name: 'Pizza Calabresa' })).toBeVisible();
});

test('atalho Bebidas mostra as bebidas no cardápio', async ({ page }) => {
  await page.goto('/cardapio?categoria=bebidas');
  await expect(page.getByTestId('product-card').filter({ hasText: 'Refrigerante' }).first()).toBeVisible();
});

test('feed de fotos: o X Frango abre o lanche para pedir', async ({ page }) => {
  await page.goto('/');
  const feed = page.getByTestId('feed');
  await feed.scrollIntoViewIfNeeded();
  await feed.getByRole('link', { name: /X Frango Assado/ }).click();
  await expect(page).toHaveURL(/\/produto\/x-frango$/);
  await expect(page.getByRole('heading', { level: 1, name: 'X-Frango' })).toBeVisible();
});

test('Pedir pizzas: só tradicionais, passo a passo tamanho → sabor', async ({ page }) => {
  await page.goto('/pizzas');
  await page.waitForLoadState('networkidle');
  await expect(page.getByRole('heading', { level: 1, name: 'Pizzas' })).toBeVisible();
  // Só há pizzas tradicionais (cardápio definitivo): o passo "Qual tipo?" é pulado.
  await expect(page.getByRole('heading', { name: 'Qual tipo você quer?' })).toHaveCount(0);
  await expect(page.getByText('Passo 1 de 2').filter({ visible: true })).toBeVisible();
  // 1) Tamanho, do maior para o menor
  await expect(page.getByRole('heading', { name: 'Qual tamanho?' })).toBeVisible();
  const sizes = await page.getByTestId('easy-order').getByRole('listitem').allTextContents();
  expect(sizes.map((t) => t.match(/\(([A-Z]+)\)/)?.[1])).toEqual(['F', 'GG', 'G', 'M', 'P']);
  await page.getByRole('button', { name: /Grande \(G\)/ }).click();
  // 2) Sabor: nome, do que é feito e preço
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
  await sheet
    .getByTestId('half-option')
    .filter({ has: page.getByText('Frango', { exact: true }) })
    .click();
  await expect(sheet.getByTestId('half-chosen')).toContainText('½ Calabresa + ½ Frango');
  await expect(sheet).toContainText('R$ 55,00');
  await sheet.getByTestId('easy-add').click();
  await expect(page.getByText('Adicionado ao carrinho: Pizza ½ Calabresa + ½ Frango')).toBeVisible();
  // O servidor confere o preço do carrinho (R$ 55,00, sem erro).
  await page.goto('/carrinho');
  const lines = page.locator('#conteudo').getByTestId('cart-lines');
  await expect(lines).toContainText('Pizza ½ Calabresa + ½ Frango');
  await expect(lines).toContainText('Metade/metade · vale o preço do sabor mais caro');
  await expect(lines.getByTestId('line-subtotal')).toHaveText('R$ 55,00');
  await expect(lines.getByRole('alert')).toHaveCount(0);
  // Na P não tem metade/metade.
  await page.goto('/pizzas?tipo=pizzas-tradicionais&tamanho=P');
  await page.getByRole('button', { name: /Pizza Calabresa/ }).click();
  await expect(page.getByRole('dialog', { name: 'Pizza Calabresa' })).toContainText('nos tamanhos M, G, GG, F');
  await expect(page.getByTestId('half-two')).toHaveCount(0);
  // Na M tem (pedido do dono, 04/12/2026).
  await page.goto('/pizzas?tipo=pizzas-tradicionais&tamanho=M');
  await page.getByRole('button', { name: /Pizza Calabresa/ }).click();
  await expect(page.getByRole('dialog', { name: 'Pizza Calabresa' }).getByTestId('half-two')).toBeVisible();
});

test('3 sabores na GG: escolhe mais dois e o servidor aceita', async ({ page }) => {
  await page.goto('/pizzas?tipo=pizzas-tradicionais&tamanho=GG');
  await page.getByRole('button', { name: /Pizza Calabresa/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Pizza Calabresa' });
  await sheet.getByTestId('half-three').click();
  await expect(sheet).toContainText('Quais são os outros 2 sabores? (0 de 2)');
  for (const flavor of ['Frango', 'Bacon']) {
    await sheet
      .getByTestId('half-option')
      .filter({ has: page.getByText(flavor, { exact: true }) })
      .click();
  }
  await expect(sheet.getByTestId('half-chosen')).toContainText('⅓ Calabresa + ⅓ Frango + ⅓ Bacon');
  await sheet.getByTestId('easy-add').click();
  await expect(page.getByText('Adicionado ao carrinho: Pizza ⅓ Calabresa + ⅓ Frango + ⅓ Bacon')).toBeVisible();
  await page.goto('/carrinho');
  const lines = page.locator('#conteudo').getByTestId('cart-lines');
  await expect(lines).toContainText('Pizza ⅓ Calabresa + ⅓ Frango + ⅓ Bacon');
  await expect(lines).toContainText('3 sabores · vale o preço do sabor mais caro');
  await expect(lines.getByRole('alert')).toHaveCount(0);
  // Na G, só até 2 sabores.
  await page.goto('/pizzas?tipo=pizzas-tradicionais&tamanho=G');
  await page.getByRole('button', { name: /Pizza Calabresa/ }).click();
  await expect(page.getByRole('dialog', { name: 'Pizza Calabresa' }).getByTestId('half-two')).toBeVisible();
  await expect(page.getByTestId('half-three')).toHaveCount(0);
});

test('Pedir pratos reúne pratos executivos, parmegianas, lasanhas e massas', async ({ page }) => {
  await page.goto('/pratos');
  for (const name of ['Pratos executivos', 'Parmegianas', 'Lasanhas', 'Massas']) {
    await expect(page.getByRole('button', { name: new RegExp(name) })).toBeVisible();
  }
  await page.getByRole('button', { name: /Lasanhas/ }).click();
  // Lasanhas têm preço único: vai direto para a lista, sem perguntar o tamanho.
  await expect(page.getByRole('heading', { name: 'Qual tamanho?' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Lasanha à Bolonhesa/ })).toContainText('R$ 69,90');
  await page.goBack();
  await page.getByRole('button', { name: /Pratos executivos/ }).click();
  await expect(page.getByRole('button', { name: /Picanha na Brasa 1,5 kg/ })).toContainText('R$ 199,90');
});

test('história da Alcinão: vídeo com capa, carrossel e Instagram', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('hero-carousel')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 });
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

test('busca e filtros do cardápio funcionam (bebidas aparecem no cardápio)', async ({ page }) => {
  await page.goto('/cardapio');
  const search = page.getByRole('searchbox', { name: 'Buscar no cardápio' });
  await search.fill('picanha');
  await expect(page.getByTestId('product-card').filter({ hasText: 'Picanha à Moda Brasileira' })).toHaveCount(1);
  await expect(page.getByTestId('product-card').filter({ hasText: 'Picanha na Chapa' })).toHaveCount(0);
  await expect(page.getByTestId('product-card').filter({ hasText: 'Pizza Muçarela' })).toHaveCount(0);
  // Bebidas aparecem no cardápio e na busca.
  await search.fill('refrigerante');
  await expect(page.getByTestId('product-card').filter({ hasText: 'Refrigerante' }).first()).toBeVisible();
  await search.fill('');
  await expect(page.getByRole('button', { name: 'Bebidas', exact: true })).toHaveCount(1);
  await page.getByRole('button', { name: 'Pizzas tradicionais', exact: true }).click();
  await expect(page).toHaveURL(/categoria=pizzas-tradicionais/);
});

test('bebida entra na mesma janela do pedido; nada de sugestão depois, no carrinho ou na finalização', async ({ page }) => {
  await page.goto('/produto/x-frango');
  await page.waitForLoadState('networkidle');
  const picker = page.getByTestId('drink-picker');
  await expect(picker).toContainText('Vai uma bebida?');
  await picker
    .getByRole('button', { name: /Incluir .*Refrigerante/ })
    .first()
    .click();
  await page.getByTestId('add-to-cart').filter({ visible: true }).click();
  await expect(page.getByText(/Adicionado ao carrinho: X-Frango \+ 1 bebida/)).toBeVisible();
  // Sem a janelinha "Vai uma bebida gelada?" depois de adicionar.
  await expect(page.getByText('Vai uma bebida gelada?')).toHaveCount(0);
  const cart = page.getByRole('dialog', { name: 'Seu carrinho' });
  await expect(cart).toBeVisible();
  await expect(cart.getByTestId('cart-lines')).toContainText('X-Frango');
  await expect(cart.getByTestId('cart-lines')).toContainText('Refrigerante');
  await expect(cart).not.toContainText('Vai uma bebida');
  await page.goto('/checkout');
  await page.waitForLoadState('networkidle');
  await expect(page.getByText(/Vai uma bebida/)).toHaveCount(0);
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

test('abrir e fechar o carrinho não muda a posição da página (iPhone)', async ({ page }) => {
  await page.goto('/cardapio');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }));
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBeGreaterThan(1000);
  const before = await page.evaluate(() => Math.round(window.scrollY));
  await page
    .getByRole('navigation', { name: 'Navegação do aplicativo' })
    .getByRole('button', { name: /Abrir carrinho/ })
    .click();
  const cart = page.getByRole('dialog', { name: 'Seu carrinho' });
  await expect(cart).toBeVisible();
  // Com a janela aberta, a página fica parada no mesmo lugar (não volta para o topo).
  await expect.poll(() => page.evaluate(() => document.body.style.top)).toBe(`-${before}px`);
  await cart.getByRole('button', { name: 'Fechar' }).click();
  await expect(cart).toBeHidden();
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBe(before);
  await expect.poll(() => page.evaluate(() => document.body.getAttribute('style'))).toBeNull();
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
