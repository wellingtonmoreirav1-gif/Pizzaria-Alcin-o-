import { z } from 'zod';
import { cartLineSchema } from './checkout';

/** Rodada enviada pelo garçom: mesa, itens (mesmo formato do carrinho do site) e chave contra envio repetido. */
export const roundSchema = z.object({
  tableId: z.uuid(),
  idempotencyKey: z.uuid(),
  items: z.array(cartLineSchema).min(1, 'Adicione pelo menos um item.').max(50, 'Envie no máximo 50 itens por vez.'),
  notes: z
    .string()
    .trim()
    .max(200, 'A observação geral pode ter no máximo 200 caracteres.')
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
});
