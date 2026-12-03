/**
 * Grupos do cardápio com página própria (/pizzas, /lanches, /petiscos, /pratos, pedido passo a
 * passo) e um catálogo na página inicial. As categorias de cada grupo seguem a ordem do cardápio.
 */
export interface MenuGroup {
  key: 'pizzas' | 'lanches' | 'petiscos' | 'pratos';
  path: string;
  title: string;
  description: string;
  slugs: string[];
}

export const MENU_GROUPS: MenuGroup[] = [
  {
    key: 'pizzas',
    path: '/pizzas',
    title: 'Pizzas',
    description: 'Pizzas tradicionais em 5 tamanhos, com até 2 sabores a partir da Grande.',
    slugs: ['pizzas-tradicionais', 'pizzas-especiais', 'pizzas-premium', 'pizzas-doces'],
  },
  {
    key: 'lanches',
    path: '/lanches',
    title: 'Lanches',
    description: 'Lanches tradicionais, especiais, Pastel Aberto e Beirute.',
    slugs: ['lanches-tradicionais', 'lanches-especiais', 'beirute'],
  },
  {
    key: 'petiscos',
    path: '/petiscos',
    title: 'Petiscos da casa',
    description: 'Porções e petiscos para dividir com a turma.',
    slugs: ['petiscos'],
  },
  {
    key: 'pratos',
    path: '/pratos',
    title: 'Pratos',
    description: 'Pratos executivos, parmegianas, lasanhas e massas.',
    // "pratos-da-casa" é a categoria dos Pratos executivos (o endereço antigo foi mantido).
    slugs: ['pratos-da-casa', 'parmegianas', 'lasanhas', 'massas'],
  },
];

export const menuGroup = (key: MenuGroup['key']) => MENU_GROUPS.find((g) => g.key === key)!;
/**
 * Bebidas (pedido do dono, 02/12/2026): aparecem no cardápio e são oferecidas DENTRO da
 * janela do pedido (DrinkPicker). Não entram nas fileiras de destaque da página inicial.
 */
export const DRINK_CATEGORY = 'bebidas';
export const HOME_HIDDEN_CATEGORIES = [DRINK_CATEGORY];
