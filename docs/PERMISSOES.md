# Permissões por papel

A permissão é conferida em três camadas: o `proxy.ts` (redirecionamento para o login), o servidor (`requireStaff` em cada página/ação/rota) e o banco (RLS e funções SQL). Esconder um link nunca é a única proteção.

| Área | Administrador | Gerente | Atendente | Garçom | Cozinha | Cliente | Visitante |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Ver e montar pedidos no site | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ |
| Ver os próprios pedidos/endereços/favoritos | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | — (link com token) |
| Painel: pedidos do site (status, taxa antes do aceite, cancelar) | ✔ | ✔ | ✔ | — | — | — | — |
| Alterar taxa de pedido **já aceito** (com justificativa) | ✔ | ✔ | — | — | — | — | — |
| Operação do dia (pausar, encerrar almoço, esgotados) | ✔ | ✔ | ✔ | — | — | — | — |
| Salão: ver mesas, abrir mesa, lançar rodadas, pedir a conta | ✔ | ✔ | ✔ | ✔ | — | — | — |
| Salão: marcar rodada como entregue | ✔ | ✔ | ✔ | ✔ | ✔ | — | — |
| Salão: cancelar rodada ainda não iniciada | ✔ | ✔ | ✔ | só a própria | — | — | — |
| Cozinha: em preparo / pronto (salão e site) | ✔ | ✔ | ✔ | — | ✔ | — | — |
| Painel do salão no notebook (mesas, comandas, impressão) | ✔ | ✔ | ✔ | — | — | — | — |
| Fechar conta, imprimir conta, histórico de contas | ✔ | ✔ | ✔ | — | — | — | — |
| Cancelar comanda sem consumo | ✔ | ✔ | ✔ | — | — | — | — |
| Cancelar comanda com consumo (com motivo) | ✔ | ✔ | — | — | — | — | — |
| Fechar conta da mesa e ver pagamentos | ✔ | ✔ | ✔ | — | — | — | — |
| Cancelar comanda **com consumo** (com motivo) | ✔ | ✔ | — | — | — | — | — |
| Mesas e impressão (cadastrar mesas, papel da impressora) | ✔ | ✔ | — | — | — | — | — |
| Cardápio, categorias, promoções, banners | ✔ | ✔ | — | — | — | — | — |
| Horários, entrega/pagamento, configurações | ✔ | ✔ | — | — | — | — | — |
| Relatórios e valores de vendas | ✔ | ✔ | — | — | — | — | — |
| Clientes (histórico por telefone, recorrentes) | ✔ | ✔ | — | — | — | — | — |
| Moderar avaliações | ✔ | ✔ | — | — | — | — | — |
| Auditoria | ✔ | ✔ | — | — | — | — | — |
| Equipe (dar/remover papéis) | ✔ | — | — | — | — | — | — |
| Anonimizar pedidos por telefone (LGPD) | ✔ | — | — | — | — | — | — |

Observações:

- O atendente vê nome, telefone e endereço **dos pedidos**, pois precisa deles para atender; não acessa a lista de clientes nem relatórios.
- **Garçom e cozinha** (desde 16/12/2026, Issue #56) não entram em nenhuma área do escritório e **não leem** os pedidos do site com dados pessoais: no banco, `is_staff()` passou a valer só para administrador, gerente e atendente. As telas do salão e da cozinha recebem do servidor apenas o necessário (mesa, itens, observações, horário). As linhas de "Salão" valem desde a etapa 2 (tela do garçom em `/garcom`, Issue #58) e as de "Cozinha" desde a etapa 3 (`/cozinha`, Issue #60); O fechamento de conta vale desde a etapa 5 (Issue #65). Garçom e cozinha que abrem uma tela do escritório voltam para a tela deles.
- Nenhum papel do painel vê credenciais técnicas: chaves ficam somente nas variáveis de ambiente da Vercel.
- Não é possível remover o último administrador.
- O primeiro administrador só pode ser criado pela função `bootstrap_first_admin` no SQL Editor do Supabase.
