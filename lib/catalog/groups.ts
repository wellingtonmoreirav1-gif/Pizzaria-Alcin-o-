/**
 * Grupos do cardápio com página própria (/pizzas, /lanches, /petiscos, /pratos, /calzones, pedido
 * passo a passo). A página inicial mostra as categorias de cada grupo e leva a esse passo a passo. As categorias de cada grupo seguem a ordem do cardápio.
 */
export interface MenuGroup {
  key: 'pizzas' | 'lanches' | 'petiscos' | 'pratos' | 'calzones' | 'bebidas';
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
    description: 'Tradicionais, especiais, premium e doces. Escolha o tamanho e os sabores de cada pizza.',
    slugs: ['pizzas-tradicionais', 'pizzas-especiais', 'pizzas-premium', 'pizzas-doces'],
  },
  {
    key: 'lanches',
    path: '/lanches',
    title: 'Lanches',
    description: 'Lanches tradicionais, especiais e Beirute, feitos na chapa.',
    slugs: ['lanches-tradicionais', 'lanches-especiais', 'beirute'],
  },
  {
    key: 'petiscos',
    path: '/petiscos',
    title: 'Petiscos da casa',
    description: 'Para dividir com a turma.',
    slugs: ['petiscos'],
  },
  {
    key: 'pratos',
    path: '/pratos',
    title: 'Pratos',
    description: 'Pratos da casa e lasanhas.',
    slugs: ['pratos-da-casa', 'lasanhas'],
  },
  {
    key: 'calzones',
    path: '/calzones',
    title: 'Calzones',
    description: 'Massa fechada e recheada, nos tamanhos P, M e G.',
    slugs: ['calzones'],
  },
  {
    key: 'bebidas',
    path: '/bebidas',
    title: 'Bebidas',
    description: 'Refrigerantes, sucos, água e cerveja, bem gelados.',
    slugs: ['bebidas'],
  },
];

export const menuGroup = (key: MenuGroup['key']) => MENU_GROUPS.find((g) => g.key === key)!;
export const groupOfCategory = (slug: string) => MENU_GROUPS.find((g) => g.slugs.includes(slug)) ?? null;
/**
 * Bebidas não aparecem no cardápio completo: são oferecidas no carrinho ("Vai uma bebida
 * gelada?"), logo depois de adicionar um lanche ou uma pizza, no cartão "Bebidas" da página
 * inicial e no pedido passo a passo (/bebidas).
 */
export const DRINK_CATEGORY = 'bebidas';
export const MENU_HIDDEN_CATEGORIES = [DRINK_CATEGORY];
