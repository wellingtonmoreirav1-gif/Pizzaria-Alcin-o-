# Logo e imagens

## Logo oficial

O site **não cria uma logo**. Não há arquivo de logo no repositório; enquanto a logo oficial não é enviada, o cabeçalho mostra apenas o nome “Alcinão” em texto (fonte do site), sem símbolo inventado.

Para colocar a logo:

1. Prepare o arquivo em **PNG com fundo transparente** ou **WebP**, com pelo menos 400 px (até 5 MB). A logo redonda do Alcinão funciona bem; a proporção original é mantida.
2. Painel → **Fotos e logo** → *Logo oficial* → **Enviar** → **Salvar logo e foto principal** (também disponível em Configurações).
3. A logo passa a aparecer no cabeçalho, no rodapé, em destaque no topo da página inicial e nos dados estruturados do Google.

> **Fundo transparente:** o arquivo recebido tem fundo preto quadrado, que aparece como um quadrado sobre a arte do topo da página. Foi preparada uma versão com fundo transparente **do mesmo desenho** (só o preto fora do círculo foi removido). Ela foi entregue na conversa e **não está no repositório**, porque o envio é feito pela equipe no painel.

Para a imagem de compartilhamento (WhatsApp/redes), o arquivo `app/opengraph-image.tsx` gera uma arte só com texto; quando houver logo/foto oficial, pode-se trocar por um arquivo `app/opengraph-image.png` (1200×630).

## Logo oficial completa (cabeçalho, carrossel e painel)

- **Desde 01/12/2026 (Issue #35):** o cabeçalho usa a **logo oficial completa** enviada pelo dono — letreiro "Pizzaria Alcinão" com o personagem de chapéu apontando para ele —, sem redesenho.
- **Arquivo:** `public/marca/logo-alcinao-completa.webp` (1181 × 575, fundo transparente). É a montagem, na mesma posição da arte original, dos dois recortes já existentes em `public/hero/` (`logo-alcinao.webp` e `personagem.webp`).
- **Onde aparece:** cabeçalho da loja, banner da marca no carrossel, menu do painel e tela de entrada do painel (componente `BrandLockup` em `components/storefront/brand-logo.tsx`).
- A logo redonda enviada em **Fotos e logo** continua no rodapé e nos dados do Google.

## Carrossel da página inicial (banners)

O topo da página inicial é um carrossel de banners gerenciado pelo painel, **sem mexer no código**: **Painel → Gerenciar banners**.

**Medidas recomendadas** (também aparecem no topo da seção do painel):

| Formato | Tamanho | Obrigatória? |
|---|---|---|
| Computador | **1920 × 700 px** | sim (ou um título) |
| Celular | **1080 × 1350 px** | não: sem ela, o celular usa a do computador recortada |

- JPG, PNG ou WebP, até 5 MB. O painel reduz para no máximo 1920 px e converte para WebP; a imagem fica guardada no Supabase Storage (bucket `catalog`, pasta `banners/`).
- **Sem distorção:** a foto sempre cobre o espaço e só as sobras das bordas são cortadas. Em cada imagem, toque na parte mais importante (o prato) para escolher o **enquadramento**; a moldura clara mostra o que aparece. Há também controles deslizantes (horizontal e vertical).
- **Prévia ao vivo** de como fica no computador e no celular, com o mesmo componente do site (`components/storefront/banner-slide.tsx`).
- **Textos opcionais:** título, descrição e texto do botão aparecem por cima da foto, com sombra. Se a arte já tem o texto, deixe em branco.
- **Link de destino:** página do site (`/cardapio?colecao=promocoes`, `/pizzas`, `/produto/x-bacon`…) ou endereço `https://`. Há atalhos prontos e a lista de produtos para escolher.
- **Ativar/desativar, editar, excluir e mudar a ordem** (setas ↑ ↓) direto na lista. Período opcional ("exibir a partir de / até"): ofertas vencidas saem sozinhas.
- **Sem nenhum banner no ar**, o carrossel mostra o **banner da marca**: logo oficial em cima e, mais abaixo e separada dela, uma composição "levitando" (sobe e desce devagar; parada para quem pede menos movimento) com pizza, refrigerante, hambúrguer e folhas de manjericão (imagens enviadas pelo dono em 02/12/2026, recortadas com fundo transparente em `public/marca/banner/`), sobre o fundo preto texturizado da arte do restaurante (`public/hero/fundo-preto.webp`). O banner inteiro leva ao cardápio. A frase de **Configurações → Chamada principal** não aparece mais na página inicial.
- **Comportamento:** passa sozinho a cada 6,5 s (a barrinha amarela mostra o tempo), pausa ao passar o mouse, tocar num botão, trocar de aba ou rolar para longe; setas, indicadores, teclado (← →) e deslizar com o dedo. Com "reduzir movimento" ligado no aparelho, não passa sozinho.
- **Código:** `components/storefront/hero-carousel.tsx`, `banner-slide.tsx`, `brand-slide.tsx`; regras em `lib/banners/` (testadas em `tests/unit/banners.test.ts`); painel em `app/admin/(painel)/banners/` e `components/admin/banners/`; banco na migration `20261201000100_banners_carrossel.sql`.

### Arte antiga da capa

Os arquivos `public/hero/` (logo, personagem e fundo preto da arte enviada em 17/11/2026) continuam no projeto: são a base da logo completa e do banner da marca. A capa animada antiga (`hero.tsx`/`hero-cover.tsx`) foi substituída pelo carrossel.

## Fotos dos produtos

Nenhuma **foto** foi gerada ou inventada, e o site não chama serviços pagos de geração de imagens.

### Ilustrações provisórias do cardápio oficial

Cada um dos 46 produtos do cardápio oficial (40 + 6 bebidas) tem uma **ilustração vetorial provisória e única** (`public/images/products/<slug>.svg`), desenhada a partir dos ingredientes cadastrados (ex.: a pizza de calabresa mostra rodelas de calabresa; a de chocolate, massa escura com granulado). As bebidas usam embalagens genéricas, **sem marcas nem rótulos de fabricantes**. O site mostra sobre elas o aviso **“Imagem ilustrativa”** (o desenho não tem texto escrito) e o texto alternativo diz “Imagem ilustrativa provisória de … (foto oficial em breve)”. Elas não são fotos e não devem ser divulgadas como tal.

- São geradas por `node scripts/generate-menu-placeholders.mjs` (sem internet e sem custo; ~500 KB no total).
- **Para trocar pela foto real:** Painel → **Fotos e logo** — lista todos os produtos por categoria, com a situação de cada um (“Ilustração provisória”, “Foto enviada”, “Sem imagem”) e o filtro **Sem foto real**. Em cada produto: **Substituir** → escolha a foto → **Salvar foto**. O texto alternativo “imagem ilustrativa” é trocado automaticamente pelo nome do produto (ou pelo texto que você escrever). Também dá para trocar no editor do produto. Reaplicar as migrations **não** sobrescreve uma foto já enviada.
- Produto sem foto nem ilustração mostra uma arte neutra com “Foto em breve” — nunca a foto de outro produto.

### Feed de fotos (página inicial)

Desde 02/12/2026 (Issue #36), no lugar do antigo "Destaque da semana", um **feed de 3 fotos** em formato 4:5 (como no Instagram): no celular desliza de lado, no computador as 3 ficam lado a lado.
- **Onde cadastrar:** Painel → **Gerenciar banners** → **Nova foto do feed** (ou, no banner, "Onde aparece: Feed de fotos"). Foto **1080 × 1350 px**, com enquadramento, título, texto, botão e link opcionais. Aparecem as 3 primeiras no ar, na ordem da lista.
- **Sem fotos no painel**, o feed mostra fotos da casa: o X Frango Assado (`public/destaques/x-frango-poster.webp`, leva ao produto), um prato e o churrasco (quadros dos vídeos do restaurante em `public/historia/`).
- Código: `components/storefront/feed-carousel.tsx`. Os vídeos do antigo destaque (`public/destaques/x-frango-loop-v2.*`) não são mais usados na página.

### Imagem da seção Destaques (página inicial)

Desde 04/12/2026 (Issue #48), a seção **Destaques** pode mostrar **uma imagem larga só**, no lugar dos cartões dos produtos em destaque. A primeira usada foi a arte do marmitex por R$ 29,90 (`public/images/banners/destaque-marmitex.webp`, 2000 × 641), que leva ao marmitex.
- **Onde cadastrar:** Painel → **Gerenciar banners** → **Nova imagem dos Destaques** (ou, no banner, "Onde aparece: Destaques"). Imagem **1101 × 353 px**; aparece só a primeira ativa da lista.
- A caixa tem a mesma proporção da arte: ela aparece **inteira** no computador e no celular, sem corte (no celular, menor; use letras grandes). Não há imagem separada para o celular.
- Sem imagem dos Destaques no ar, a seção volta a mostrar os cartões dos produtos marcados como destaque. Quando houver pedidos suficientes, a fileira "Mais vendidos" aparece logo abaixo da imagem.
- O topo da página continua sendo o carrossel (1920 × 700 no computador, 1080 × 1350 no celular). Em 04/12/2026 a arte do marmitex chegou a ir para o topo por engano (PR #47) e foi desfeita no mesmo dia.
- Código: `components/storefront/destaque-banner.tsx` e `components/storefront/home-showcase.tsx`.

### Página inicial (ordem)

- Carrossel de banners → "Bateu a fome? Peça agora." com busca → atalhos com ícones (Pizzas, Lanches, Petiscos da casa, Pratos, Bebidas, Promoções, Mais vendidos) → Destaques (imagem larga do painel, se houver) → Mais vendidos (ou os cartões de Destaques, enquanto não há pedidos suficientes e não há imagem) → Promoções (quando houver) → **feed de 3 fotos** → **Escolha pela categoria** (faixas) → avaliações → história → Bom saber → WhatsApp.
- Desde 02/12/2026 (Issue #37, crítica de design): os produtos vêm logo depois dos atalhos, para o cliente ver pizza e preço na primeira rolagem (antes eram cerca de 2,5 telas no celular). As faixas de categoria foram para baixo do feed, longe dos atalhos, para não repetir as mesmas categorias uma depois da outra.
- Desde 01/12/2026, a pedido do dono, a página inicial **não repete o cardápio completo** ("O que você quer hoje?"): ele fica em /cardapio e nas páginas /pizzas, /lanches, /petiscos e /pratos (pedido passo a passo).

### Nossa história (página inicial)

Logo abaixo dos blocos "Pedir …": linha do tempo que desce com a rolagem — "No início, a Alcinão era um restaurante de sucesso." → "Até que uma tragédia aconteceu…" com o vídeo "Das cinzas à inauguração" (capa por cima) → carrossel 3D com 3 vídeos → botão para o Instagram @pizzariaalcinao.
- Vídeos do Instagram do restaurante, comprimidos para 540×960 (≈13 MB no total) em `public/historia/` (`video-1.mp4` a `video-4.mp4`), com capa `capa-das-cinzas.webp` e quadros de prévia `video-2..4.webp`. Só baixam quando a pessoa dá play.
- Para recomprimir um vídeo novo: `ffmpeg -i entrada.mp4 -vf scale=540:960 -c:v libx264 -preset slow -crf 28 -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart public/historia/video-N.mp4`.
- Código: `components/storefront/story-timeline.tsx`.

### Fotos das categorias (faixas de ponta a ponta)

- Desde 02/12/2026 (Issue #36; posição mudada na Issue #37), depois do feed de fotos, a seção **Escolha pela categoria** tem uma faixa por categoria: Pizzas, Calzones, Lanches, Petiscos da casa, Pratos e Bebidas. Cada faixa leva à categoria.
- **Foto:** Painel → **Fotos e logo → Fotos das categorias**, tamanho recomendado **1290 × 480 px**. Nos grupos com várias categorias (Pizzas, Lanches, Pratos) vale a foto da primeira que tiver foto, na ordem do cardápio (ex.: **Pizzas tradicionais** para a faixa Pizzas).
- **Com foto**, a faixa vai de ponta a ponta, com o nome da categoria e o botão "Ver …" (claro) por cima; no computador a altura para em cerca de 384 px (a foto é recortada pelo centro, sem esticar).
- **Sem foto**, a categoria aparece como um cartão compacto (nome + quantas opções), em 2 colunas no celular e 3 no computador, para não encher a página de faixas vazias.
- Código: `components/storefront/category-bands.tsx`.

### Direção de arte (todo o cardápio)

- Fotografia gastronômica profissional e realista; ingredientes nítidos; queijo derretido natural; massa e borda realistas.
- Fundo escuro (pedra/carvão fosco) com toques discretos de vermelho e dourado, coerente com a identidade do site (fundo preto, cinza, dourado nos preços, vermelho nas ações).
- **Paleta de cores (02/12/2026, escolhida pelo dono)** — cada cor tem uma função fixa (tokens em `app/globals.css`):
  - **Burger `#D83030`** — só a ação principal de cada tela: Pedir agora, botão "+" dos cartões, Adicionar ao pedido, carrinho, botão do banner do topo; também o selo de promoção e a opção escolhida. **Não** usar vermelho cheio em ações secundárias (Issue #37): "Incluir" das bebidas tem contorno claro com "+" vermelho; as escolhas do passo a passo são vinho (Barbecue) com seta vermelha e ficam vermelhas só quando tocadas; o atalho Promoções é vinho com ícone vermelho; os botões do feed e das faixas de categoria são claros.
  - **Barbecue `#3C1518`** — fundo (versão mais escura `#1C0D0E`) e superfícies: cartões, cabeçalho, barra de baixo, janelas, faixa final do WhatsApp; também o menu do painel.
  - **Chicken `#DE994E`** — preços, palavras em destaque, ícones, estrelas, barrinha do carrossel, foco do teclado, atalho Mais vendidos.
  - **Fish `#F2D7AD`** — textos e títulos (creme no lugar do branco puro); faixa "Bom saber" (creme com texto Barbecue e destaques em Burger); no painel, o fundo creme bem claro.
  - **Mex & Veg `#323832`** — só os ladrilhos dos atalhos de categoria (em áreas grandes destoava, 02/12/2026). Áreas secundárias e o rodapé usam tons de Barbecue.
  - O verde do WhatsApp fica só no botão "Falar no WhatsApp" (cor reconhecida pelos clientes). Títulos em Plus Jakarta Sans e textos em Inter.
- Luz quente lateral (pizzas, churrasco) ou luz natural suave (almoço, sobremesas).
- Proporção **4:3** (1600×1200 px), produto ocupando o quadro.
- Sem marca d’água, sem texto, sem mãos/pessoas, sem ingredientes que o produto não tem.

### Lista de produção de imagens

Depois de cadastrar o cardápio, baixe em **Painel → Cardápio → Lista de fotos (CSV)**. Para cada produto (e cada sabor de pizza) a planilha traz: nome, descrição visual, composição, enquadramento, iluminação, fundo, proporção, **prompt** pronto e nome de arquivo sugerido. O mesmo briefing aparece na página de edição de cada produto.

Os prompts usam somente nome, descrição e ingredientes cadastrados; por isso, **descreva bem os ingredientes** no cadastro antes de gerar as fotos.

### Como produzir e enviar

1. Opção A — fotógrafo: use a lista como roteiro da sessão (mais fiel ao produto real).
2. Opção B — ferramenta de geração de imagens (ex.: geradores com licença de uso comercial): cole o prompt, gere algumas variações e **escolha só imagens fiéis ao produto real**, sem deformações.
3. Envie pelo painel: **Cardápio → produto → Foto principal → Enviar → Salvar produto**. O painel reduz a foto para no máximo 1600 px em WebP e guarda no Supabase Storage (bucket `catalog`, pasta `products/`).
4. Preencha o **texto alternativo** (ex.: “Pizza de calabresa com cebola em rodelas”).
5. Antes de publicar, revise todas as fotos contra os produtos reais (checklist em [PENDENCIAS.md](PENDENCIAS.md)).

Também é possível colocar arquivos em `public/images/products/` e usar o caminho `/images/products/arquivo.webp`, mas isso exige novo deploy; o envio pelo painel é o recomendado.
