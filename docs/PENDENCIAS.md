# Pendências e checklist de publicação

## Informações que ainda precisam ser fornecidas

Tudo abaixo é preenchido **pelo painel**, sem mexer no código.

| Informação | Onde cadastrar | Situação |
|---|---|---|
| Logo oficial | **Painel → Fotos e logo** | **upload manual pela equipe** — arquivo recebido em 21/10/2026; não foi colocado no código. Envie de preferência a versão com fundo transparente (PNG) |
| Foto principal da página inicial | Painel → Fotos e logo | upload manual pela equipe (opcional) |
| Fotos dos produtos | **Painel → Fotos e logo** (lista de todos os produtos, com filtro “Sem foto real”) | **upload manual pela equipe** — até lá aparecem **ilustrações provisórias** identificadas como tal |
| Cardápio | Cardápio | **definitivo, cadastrado** em 03/12/2026 (Issue #40, migration `20261203000100_cardapio_definitivo.sql`): 60 produtos à venda, todos com preço informado pelo dono (ver abaixo) |
| Fotos dos produtos novos | **Painel → Fotos e logo** | **upload manual pela equipe** — até lá mostram “Foto em breve” |
| Pizza meio a meio (2 sabores) | — | **definido** em 21/10/2026: só G, GG e F, vale o sabor mais caro (ver REGRAS-DE-PRECO.md). Desde 03/12/2026 só há pizzas tradicionais |
| Sobremesas, almoço, churrasco, combos | Cardápio | não informados (categorias antigas ficaram ocultas, não apagadas) |
| Taxas de entrega / bairros atendidos | Entrega e pagamento | pendente (opcional; senão a taxa é sempre confirmada pela equipe) |
| Horários por dia da semana | Horários | hoje todos os dias ativos com 10h30 (almoço até encerrar) e 18h30–23h |
| Formas de pagamento por modalidade | Entrega e pagamento | configuradas com as formas informadas; revisar |
| Política de cancelamento | Configurações | feito em 04/12/2026 (aparece em Termos de uso) |
| E-mail para pedidos de privacidade | Configurações | pendente |
| Número no endereço / coordenadas do restaurante | Configurações | não informado (opcional) |
| Instagram e outros contatos | Configurações | opcional |
| **Banners do carrossel** (promoções, combos, churrasco, pratos) | **Painel → Gerenciar banners** | **upload manual pela equipe** — computador 1920 × 700 px e, opcional, celular 1080 × 1350 px. Sem banner no ar, aparece o banner da marca. Exige a migration `20261201000100_banners_carrossel.sql` aplicada no banco |
| Revisão jurídica dos textos de privacidade e termos | `/privacidade`, `/termos` | pendente |

### Página inicial (decisões em aberto)

- [x] **Bebidas (decidido em 02/12/2026):** aparecem no cardápio e são oferecidas **dentro da janela do pedido** (todas as que têm preço), para incluir na mesma hora. Não há mais sugestão depois de adicionar, no carrinho nem na finalização. Só aparecem as que têm preço cadastrado (Painel → Conferência de preços).
- [ ] **Telefone para ligação:** só há o número de WhatsApp cadastrado. Se ele também atende ligações, dá para incluir um botão "Ligar".
- [ ] **Primeiro destaque:** hoje é o lanche "Alcinão — Especial da Casa" (marcado como destaque no cadastro). Para abrir com uma pizza, ajustar em Painel → Cardápio.
- [x] **Churrasco (03/12/2026):** os cortes na brasa (picanha e contra-filé de 1 kg e 1,5 kg) estão em Pratos executivos. O rodízio continua só presencial.

## Cardápio definitivo (03/12/2026)

Enviado pelo dono como cardápio **definitivo**, com os preços. Tudo entra **conferido** (pode ser pedido na hora).

| Grupo | Itens |
|---|---|
| Pizzas | **Só as tradicionais** (Muçarela, Calabresa, Frango, Marguerita, Portuguesa e Bacon): P 30,00 · M 45,00 · G 55,00 · GG 65,00 · F 80,00, com bordas recheadas |
| Calzones | Mantidos (P 38,00 · M 42,00 · G 47,00) |
| Lanches | Os que já existiam + **X-Salada** 19,90, **X-Filé de Frango** 19,90, **Pastel Aberto** 29,90 e **Beirute** 59,90 (serve 3) |
| Porções e petiscos | **Frango à Passarinho**, **Isca de Frango** e **Isca de Peixe (Tilápia)**, 59,90 cada (servem 3), + os que já existiam |
| Pratos executivos (servem 1) | Picanha à Moda Brasileira 49,90 · Contra-Filé 39,90 · Filé de Tilápia 39,90 · Filé de Frango 34,90 · Filé Mignon Executivo 49,90 · Filé ao Molho Madeira 49,90 |
| Pratos executivos (servem 3) | Filé Martin Siqueira 159,90 · Picanha na Brasa 1 kg 149,90 · 1,5 kg 199,90 · Contra-Filé na Brasa 1 kg 139,90 · 1,5 kg 179,90 (confirmado pelo dono: o de 179,90 é o de 1,5 kg) |
| Parmegianas | Carne Especial 99,90 e Frango Especial 89,90 (finalizadas na mesa, servem 3) · Carne 69,90 e Frango 59,90 (servem 2) |
| Lasanhas (servem 2) | À Bolonhesa, Presunto e Queijo, Frango e Queijo — 69,90 cada (preço único) |
| Massas (servem 1) | Espaguete à Bolonhesa e Espaguete ao Molho Branco (com filé de frango) — 39,90 cada |
| Bebidas | Coca-Cola lata 6,00 / 1 litro vidro 10,00 · Fanta Laranja lata 6,00 / 1 litro 10,00 · Guaraná lata 6,00 · Cajuína lata 6,00 / 1 litro 8,00 · H2OH! 500 ml 8,00 · Red Bull 14,00 · Cachaça lata 10,00 / garrafa 15,00 · Brahma Long Neck 5,00 · Budweiser 10,00 · Heineken 10,00 |

**Almoço (04/12/2026, Issue #44):** no almoço a casa só vende **bebidas e marmitex**. Todos os produtos de comida ficam **somente noite** (migration `20261204000100_almoco_so_bebidas_e_marmitex.sql`); bebidas em qualquer turno. O marmitex é cadastrado como **somente almoço**. Produto novo criado pelo painel entra em “qualquer turno”: ajuste em Painel → Cardápio → **Horário de oferta**. Lembre de tocar em **Encerrar almoço de hoje** (Painel → Operação do dia) quando o almoço acabar, senão o marmitex continua disponível à noite.

**Marmitex (04/12/2026, Issue #44; tamanhos e carnes em 05/12/2026, Issue #54):** dois tamanhos, **Pequeno R$ 25,00** e **Grande R$ 29,90** (as mesmas escolhas; muda só a quantidade), **somente almoço**, até **5 acompanhamentos do dia** (mínimo 1) e **1 ou 2 carnes** (carne assada, frango assado ou linguiça; na sexta, também **lasanha de carne** ou **panqueca de frango**, que saíram dos acompanhamentos — migration `20261205000300_marmitex_pequeno_e_carnes.sql`), pelo mesmo preço. Cada acompanhamento tem os dias em que é servido (tabela `option_value_weekdays`, migration `20261204000200_marmitex.sql`); o site mostra só os do dia, no fuso da loja. Dia sem acompanhamento cadastrado: o marmitex aparece como **“Hoje não tem”**.

**Salão (16 e 17/12/2026, Issues #56, #58, #60, #63, #65 e #67 — etapas 1 a 6, concluído):** banco, permissões, tela do garçom no celular (`/garcom`), tela da cozinha (`/cozinha`), painel do salão com impressão (Painel → **Salão**) e fechamento de conta (comanda da mesa → **Fechar conta**; histórico em Salão → **Contas fechadas**) prontos. Para usar quando as telas chegarem: (1) cadastrar as mesas reais em Painel → **Mesas e impressão** (dá para criar “Mesa 1” a “Mesa N” de uma vez) e medir o rolo da impressora térmica (58 ou 80 mm); (2) cada garçom e a cozinha criam a própria conta em /conta e o administrador dá o papel **Garçom** ou **Cozinha** em Painel → Equipe. Os garçons entram pelo celular em **/garcom** e a cozinha em **/cozinha** (mesmo login do painel; na cozinha, toque em “Ligar som de aviso” uma vez). Fluxo completo testado de ponta a ponta. Manual do dia a dia: **[docs/SALAO.md](SALAO.md)**.

**Impressora térmica do caixa (papel sair sozinho):** (1) instale o driver da impressora e deixe-a como **impressora padrão**, com o papel de 58 ou 80 mm (o mesmo escolhido em Painel → Mesas e impressão); (2) crie um atalho do Google Chrome (ou Edge) na área de trabalho → botão direito → Propriedades → no campo “Destino”, acrescente no final ` --kiosk-printing`; (3) feche o navegador, abra pelo atalho, entre em Painel → **Salão**, toque em **Imprimir neste computador** e em **Imprimir teste**; (4) deixe essa tela aberta e o computador sem entrar em descanso. Sem o atalho, a janela de impressão aparece a cada pedido (é só tocar em Imprimir). Em Chromebook não dá para usar o atalho.

| Dia | Acompanhamentos |
|---|---|
| Segunda | Feijão no cuscuz, Baião com queijo, Feijão carioca, Arroz refogado, Arroz de leite, Arroz branco, Macarrão espaguete, Purê de mandioca, Batata doce, Macaxeira cozida |
| Terça | sem almoço |
| Quarta | Feijão preto, Feijão no cuscuz, Feijão carioca, Arroz de bibiro, Arroz de leite, Arroz branco, Macarrão espaguete, Couve refogada, Farofa de calabresa, Batata doce, Macaxeira cozida, Farofa amarela |
| Quinta | Feijão carioca, Feijão no cuscuz, Arroz refogado, Arroz branco, Arroz de leite, Macarronada, Macarrão espaguete, Fricassê de frango |
| Sexta | Feijão carioca, Feijão no cuscuz, Arroz refogado, Arroz branco, Arroz de leite, Macarrão espaguete, Panqueca de frango, Lasanha de carne, Batata doce, Macaxeira cozida |
| Sábado | Rubacão, Feijão carioca, Feijão no cuscuz, Arroz refogado, Arroz branco, Arroz de leite, Macarrão espaguete, Macarrão parafuso, Batata doce, Macaxeira cozida, Farofa amarela, Farofa branca |
| Domingo | **pendente**: o dono vai enviar a lista (até lá, “Hoje não tem”) |

Os dias de cada acompanhamento ainda não são editáveis pelo painel: mudanças na lista são feitas por migration. No painel dá para marcar um acompanhamento como esgotado no dia.

**Saíram do site** (ficam escondidos, **não apagados**, para os pedidos antigos): pizzas especiais, premium e doces; molhos; pratos da casa antigos (Picanha na Chapa, Filé Mignon na Chapa, Filé à Parmegiana de Frango, Peixe Frito); lasanhas antigas (P/M/G); “Cerveja” genérica e água mineral; tamanhos de bebida que não estão na lista (ex.: Coca-Cola 600 ml e 2 litros). Para voltar com algum, reative em Painel → Cardápio.

**Fotos enviadas pelo dono** (03 a 05/12/2026): Isca de Frango, Isca de Peixe (Tilápia), Pastel Aberto, Calabresa do Chef, os 11 pratos executivos, as 4 parmegianas (mesma foto para carne e frango), as 2 massas, Guaraná, Red Bull, Brahma Long Neck, Budweiser e Heineken. As demais o dono envia pelo painel. Ficam em `public/images/cardapio/` e são ligadas aos produtos pela migration `20261203000200_fotos_do_cardapio.sql`, que só preenche produto sem foto ou com ilustração provisória (foto enviada pelo painel não é trocada). Exceção pedida pelo dono em 04/12/2026: a Calabresa do Chef troca a foto do painel pela nova. Os demais produtos novos mostram “Foto em breve” até a foto chegar.

Textos para conferir no painel: “queijo máximo” no Pastel Aberto foi mantido como o dono escreveu; “catrinado” virou “gratinado” no Filé Martin Siqueira.

## Preços que precisam ser confirmados

Hoje **nenhum** item à venda está sem preço. Produto **novo** criado pelo painel entra “em conferência”: aparece com “Preço a definir” e **não pode ser pedido** (nem pela tela nem pela API) até alguém com papel de gerente/administrador informar o valor em **Painel → Conferência de preços** → **Salvar e confirmar valores**. Valor 0,00 não é aceito para produto (evita liberar um item de graça por engano). Quem confirmou e quando fica gravado pelo banco e na Auditoria.

## Dados de exemplo

A limpeza dos itens “[EXEMPLO]” foi autorizada em 21/10/2026 e está na migration `20261021000200_remove_demo.sql` (mesmo conteúdo de `supabase/remove-demo.sql`): ao aplicar as migrations no Supabase, os produtos de demonstração são removidos (ou arquivados, se algum pedido os usou). Só afeta itens marcados como demonstração. **Não rode `seed-demo.sql` no banco de produção.**

## Verificação final antes de divulgar

Marque somente depois de conferir no **site publicado**.

- [ ] Site acessível pelo domínio com HTTPS (cadeado)
- [ ] Logo correta no cabeçalho e rodapé
- [ ] Dados de exemplo removidos (sem “[EXEMPLO]”; painel sem aviso de demonstração)
- [ ] Produtos cadastrados e publicados
- [ ] Imagens corretas e fiéis aos produtos (sem foto trocada)
- [ ] Preços revisados (inclusive por tamanho, bordas, adicionais e regra de pizza meio a meio)
- [ ] **Conferência de preços** vazia (painel sem o aviso “preço(s) aguardando conferência”)
- [ ] Horários configurados e status “aberto/fechado” correto no celular
- [ ] Encerrar almoço e pausar pedidos testados
- [ ] WhatsApp correto: fazer um pedido de teste e conferir que abre o número **(83) 99921-6691** com a mensagem completa
- [ ] Mapa funcionando e localização **opcional** (testar aceitar e recusar no celular)
- [ ] Taxas/bairros configurados (ou equipe treinada para confirmar a taxa)
- [ ] Login administrativo seguro (senha forte; somente pessoas autorizadas em Equipe)
- [ ] Pedido de teste registrado, avançado até “Concluído” e depois cancelado/anonimizado se necessário
- [ ] Relatórios mostrando o pedido de teste
- [ ] Envio de imagem pelo painel funcionando (Storage)
- [ ] E-mail de confirmação de conta e de recuperação de senha chegando
- [ ] Política de privacidade e termos revisados e publicados
- [ ] Testes automatizados executados (`npm test`, `npm run test:db`, `npm run test:e2e`)
- [ ] Rotina `pg_cron` de limpeza agendada
- [ ] Backup configurado (Supabase Pro) ou rotina de `pg_dump` documentada e testada
- [ ] Alertas de uso/gastos ativados na Vercel e no Supabase
