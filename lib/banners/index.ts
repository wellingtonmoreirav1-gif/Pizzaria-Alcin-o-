/**
 * Regras dos banners do carrossel da página inicial (Painel → Gerenciar banners).
 * Puras: sem Next.js, React ou Supabase (testadas em tests/unit/banners.test.ts).
 */

/** Tamanhos recomendados. O carrossel recorta (nunca estica) para esses formatos. */
export const BANNER_SIZES = {
  desktop: { width: 1920, height: 700, label: 'Computador' },
  mobile: { width: 1080, height: 1350, label: 'Celular' },
  /** Seção "Destaques" da página inicial: uma imagem larga só, inteira no computador e no celular (04/12/2026). */
  destaque: { width: 1101, height: 353, label: 'Destaques' },
} as const;
export type BannerTarget = keyof typeof BANNER_SIZES;

/** Lado maior depois da compressão no navegador (cobre os 1920 px do computador). */
export const BANNER_MAX_SIDE = 1920;

export const BANNER_LIMITS = { title: 80, body: 200, ctaLabel: 30, imageAlt: 200 } as const;

/** Onde o banner aparece: carrossel do topo, feed de fotos ou a imagem larga da seção "Destaques". */
export const BANNER_PLACEMENTS = ['carrossel', 'feed', 'destaque'] as const;
export type BannerPlacement = (typeof BANNER_PLACEMENTS)[number];
/** O feed mostra no máximo 3 fotos (as primeiras no ar, na ordem do painel). */
export const FEED_LIMIT = 3;

/** Local válido; qualquer outro valor (ou banco sem a coluna) vale como carrossel. */
export function toPlacement(value: unknown): BannerPlacement {
  return value === 'feed' || value === 'destaque' ? value : 'carrossel';
}

export interface BannerFocus {
  x: number;
  y: number;
}

export const CENTER_FOCUS: BannerFocus = { x: 50, y: 50 };

/** Valores do formulário do painel (Gerenciar banners → novo/editar). */
export interface BannerFormValues {
  placement: BannerPlacement;
  title: string;
  body: string;
  imageUrl: string;
  mobileImageUrl: string;
  imageAlt: string;
  focus: BannerFocus;
  mobileFocus: BannerFocus;
  ctaLabel: string;
  ctaHref: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
}

export const EMPTY_BANNER: BannerFormValues = {
  placement: 'carrossel',
  title: '',
  body: '',
  imageUrl: '',
  mobileImageUrl: '',
  imageAlt: '',
  focus: CENTER_FOCUS,
  mobileFocus: CENTER_FOCUS,
  ctaLabel: '',
  ctaHref: '',
  isActive: true,
  startsAt: '',
  endsAt: '',
};

/** Ponto de foco em % inteiro entre 0 e 100 (valores inválidos voltam ao centro). */
export function clampFocus(value: unknown): number {
  const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : Number.NaN;
  if (!Number.isFinite(n)) return 50;
  return Math.min(100, Math.max(0, Math.round(n)));
}

/** Valor de `object-position` do CSS para o recorte (ex.: "30% 60%"). */
export function focusToObjectPosition(focus: BannerFocus): string {
  return `${clampFocus(focus.x)}% ${clampFocus(focus.y)}%`;
}

/**
 * Link do banner: página do próprio site ("/cardapio?colecao=promocoes", "/produto/x-bacon")
 * ou endereço seguro "https://". Mesma regra da tabela no banco.
 */
export function isValidBannerHref(href: string | null): boolean {
  if (href === null || href === '') return true;
  return /^(\/[^/\s][^\s]*|https:\/\/[^\s]+)$/.test(href);
}

export interface BannerSchedule {
  isActive?: boolean;
  startsAt: string | null;
  endsAt: string | null;
}

/** No ar agora: ativo e dentro do período (ofertas vencidas somem sozinhas). */
export function isBannerLive(b: BannerSchedule, now: Date): boolean {
  if (b.isActive === false) return false;
  if (b.startsAt && new Date(b.startsAt) > now) return false;
  if (b.endsAt && new Date(b.endsAt) <= now) return false;
  return true;
}

/** Imagem do celular: a própria, se enviada; senão a do computador (recortada). */
export function mobileImageOf(b: { imageUrl: string | null; mobileImageUrl: string | null }): string | null {
  return b.mobileImageUrl || b.imageUrl || null;
}

/** Texto alternativo: o escrito pela equipe, senão o título, senão genérico. */
export function bannerAlt(b: { imageAlt: string | null; title: string | null }): string {
  return b.imageAlt?.trim() || b.title?.trim() || 'Promoção do Alcinão';
}

/**
 * Nova ordem depois de subir (-1) ou descer (+1) um banner. Devolve a lista de ids na
 * ordem final (a posição vira o novo sort_order, sem números repetidos).
 */
export function moveInOrder(ids: string[], id: string, direction: -1 | 1): string[] {
  const from = ids.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  next[from] = ids[to] as string;
  next[to] = id;
  return next;
}

/** Classificação da proporção da imagem enviada, para avisar a equipe antes de publicar. */
export function ratioAdvice(width: number, height: number, target: BannerTarget): string | null {
  if (!width || !height) return null;
  const size = BANNER_SIZES[target];
  const ideal = size.width / size.height;
  const ratio = width / height;
  const diff = Math.abs(ratio - ideal) / ideal;
  if (width < size.width * 0.6) return `Imagem pequena (${width} × ${height}). Pode ficar sem nitidez; o ideal é ${size.width} × ${size.height}.`;
  if (diff > 0.35) return `Formato diferente do ideal (${size.width} × ${size.height}). Escolha o enquadramento: as bordas serão cortadas, sem esticar.`;
  return null;
}
