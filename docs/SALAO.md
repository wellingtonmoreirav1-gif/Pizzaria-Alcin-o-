# Manual do salão (mesas, cozinha e caixa)

Guia do dia a dia do atendimento nas mesas. Detalhes técnicos ficam em `docs/ARQUITETURA.md`; quem pode fazer o quê, em `docs/PERMISSOES.md`.

## Antes de começar (uma vez só)

1. **Mesas:** Painel → **Mesas e impressão** → crie as mesas (dá para criar “Mesa 1” até “Mesa N” de uma vez). Mesa que não existe mais: **Arquivar** (os pedidos antigos continuam guardados).
2. **Papel da impressora:** na mesma tela, escolha **58 mm** ou **80 mm** (meça o rolo).
3. **Equipe:** cada garçom e a cozinha criam a própria conta em **/conta** com e-mail e senha. Depois o administrador entra em Painel → **Equipe** e dá o papel **Garçom** ou **Cozinha**.
4. **Computador do caixa com a impressora térmica:**
   1. deixe a impressora como **padrão** do computador;
   2. crie um atalho do Chrome (ou Edge) com ` --kiosk-printing` no fim do campo “Destino” (assim o papel sai sem abrir a janela de impressão);
   3. abra o painel por esse atalho → **Salão** → **Imprimir neste computador** → **Imprimir teste**.

## Cores das mesas

| Cor | Quer dizer |
|---|---|
| Verde | **Livre** |
| Vermelho | **Ocupada** (já tem consumo) |
| Amarelo | **Em preparo** (tem pedido na cozinha) |
| Azul | **Pronto** (tem pedido para levar à mesa) |
| Cinza | **Conta pedida** |

As telas se atualizam sozinhas. Se a internet oscilar, aparece “Conferindo a cada 15 s” e elas continuam se atualizando.

## Garçom (celular) — **/garcom**

**Ícone na tela inicial (uma vez por celular):** abra **/garcom** já logado e:
- **Android (Chrome):** menu **⋮** → **Adicionar à tela inicial** (ou **Instalar app**) → **Adicionar**.
- **iPhone (Safari):** botão **Compartilhar** (quadrado com seta) → **Adicionar à Tela de Início** → **Adicionar**.

O ícone se chama **Garçom** e abre direto nas mesas, em tela cheia. Na cozinha é igual, a partir de **/cozinha** (ícone **Cozinha**).

1. Entre com o seu e-mail e senha. Você cai direto nas mesas.
2. Toque na mesa. Mesa livre abre na hora; numa mesa já aberta por outro garçom, o seu pedido entra na mesma conta.
3. **Adicionar itens** → escolha no cardápio (tamanhos, sabores e bordas iguais aos do site) → **Conferir** → observação para a cozinha, se tiver → **Enviar para a cozinha**.
   - Se a internet cair no envio, toque de novo: a cozinha **não** recebe em dobro.
4. Quando o pedido ficar **Pronto** (azul), leve à mesa e toque em **Levei à mesa**.
5. Errou o pedido? **Cancelar** (só nos pedidos que você lançou) funciona enquanto a cozinha ainda não começou. Depois disso, peça ao caixa.
6. Cliente pediu a conta: **Cliente pediu a conta** (a mesa fica cinza no caixa).

Garçom não vê pedidos do site nem dados de clientes, e não fecha conta.

## Cozinha (tablet, notebook ou TV) — **/cozinha**

1. Entre com o login da cozinha e toque em **Ligar som de aviso** (uma vez por aparelho).
2. Três colunas: **Recebido → Em preparo → Pronto**. Toque em **Começar preparo** e depois em **Pronto**.
3. Aparecem os pedidos das mesas e os pedidos do site **já aceitos** pelo atendente (sem nome, telefone ou endereço). Cartão vermelho: passou de 25 minutos.
4. Nas mesas, **Entregue** tira o pedido da tela. No site, o atendente cuida da entrega ou retirada.

## Caixa (notebook) — Painel → **Salão**

- **Impressora:** cada pedido novo dos garçons sai sozinho, uma vez, com a mesa em letra grande. Deixe a tela do Salão aberta. Se um papel não saiu ou rasgou: abra a mesa → **Imprimir de novo** (sai marcado “2ª VIA”).
- **Comanda:** toque na mesa para ver tudo o que foi pedido, por horário, com garçom, observações e total (sem taxa de serviço).
- **Imprimir conta:** papel para o cliente conferir antes de pagar.
- **Fechar conta:**
  1. escolha a forma: **Pix**, **Dinheiro**, **Crédito** ou **Débito**;
  2. no dinheiro, digite em **Cliente entregou** e o troco aparece;
  3. conta dividida: **Outra forma de pagamento** (ex.: parte no Pix, parte no dinheiro) ou **Dividir por N pessoas**;
  4. quando “Falta” chegar a **R$ 0,00**, toque em **Fechar conta**. A mesa fica verde na hora e dá para **Imprimir recibo**.
- **Contas fechadas** (botão no topo do Salão): contas do dia, quanto entrou em cada forma de pagamento e o troco dado. Use as setas para ver outros dias.

## Quando algo dá errado

| Situação | O que fazer |
|---|---|
| “Ainda tem pedido na cozinha” e não fecha a conta | Se já foi servido, toque em **Já foi servido: marcar pronto**. Se não vai sair, **Cancelar pedido** naquele pedido. |
| Pedido lançado na mesa errada | No caixa, abra a mesa → **Cancelar pedido** → o garçom lança de novo na mesa certa. |
| Mesa aberta por engano (sem consumo) | Abra a mesa → **Cancelar comanda**. |
| Cliente foi embora sem pagar / comanda com consumo para cancelar | Só **gerente ou administrador**: **Cancelar comanda** e escreva o motivo. Não entra nas vendas. |
| Pediram mais depois de pedir a conta | É só o garçom lançar: a mesa volta a ficar ocupada e o novo valor entra na conta. |
| Papel não saiu | Confira se a tela do Salão está aberta neste computador com “Este computador imprime os pedidos dos garçons”; use **Imprimir de novo**. |
| A janela de impressão aparece a cada pedido | O navegador não foi aberto pelo atalho com `--kiosk-printing` (veja “Antes de começar”). |

## Vendas e relatórios

- No salão, a **venda é a conta da mesa**, e ela só conta **depois de paga** (com a data do pagamento). Pedido entregue com a conta aberta ainda não é venda.
- **Início:** “Mesas abertas”, “Contas fechadas hoje” e, para gerente e administrador, quanto entrou nas mesas hoje.
- **Relatórios:** cartão “Salão (contas pagas)”, modalidade “Mesas do salão” e formas de pagamento (a conta dividida aparece em cada forma usada). Definições em `docs/RELATORIOS.md`.
