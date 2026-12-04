import { describe, expect, it } from 'vitest';
import {
  BANNER_SIZES,
  bannerAlt,
  clampFocus,
  focusToObjectPosition,
  isBannerLive,
  isValidBannerHref,
  mobileImageOf,
  moveInOrder,
  ratioAdvice,
  toPlacement,
} from '@/lib/banners';

describe('banners do carrossel', () => {
  it('tamanhos recomendados para computador e celular', () => {
    expect(BANNER_SIZES.desktop).toMatchObject({ width: 1920, height: 700 });
    expect(BANNER_SIZES.mobile).toMatchObject({ width: 1080, height: 1350 });
    // Seção Destaques: uma imagem larga só, igual no computador e no celular.
    expect(BANNER_SIZES.destaque).toMatchObject({ width: 1101, height: 353 });
  });

  it('local do banner: carrossel, feed ou destaque; qualquer outro vale como carrossel', () => {
    expect(toPlacement('feed')).toBe('feed');
    expect(toPlacement('destaque')).toBe('destaque');
    expect(toPlacement('carrossel')).toBe('carrossel');
    expect(toPlacement('rodape')).toBe('carrossel');
    expect(toPlacement(undefined)).toBe('carrossel');
  });

  it('ponto de foco fica entre 0 e 100 e volta ao centro quando inválido', () => {
    expect(clampFocus(30)).toBe(30);
    expect(clampFocus('72.6')).toBe(73);
    expect(clampFocus(-5)).toBe(0);
    expect(clampFocus(140)).toBe(100);
    expect(clampFocus('')).toBe(50);
    expect(clampFocus('abc')).toBe(50);
    expect(clampFocus(null)).toBe(50);
    expect(focusToObjectPosition({ x: 10, y: 90 })).toBe('10% 90%');
    expect(focusToObjectPosition({ x: 200, y: Number.NaN })).toBe('100% 50%');
  });

  it('link aceita página do site ou https, como a regra do banco', () => {
    for (const ok of [null, '', '/cardapio?colecao=promocoes', '/produto/x-bacon', '/pizzas', 'https://instagram.com/pizzariaalcinao']) {
      expect(isValidBannerHref(ok)).toBe(true);
    }
    for (const bad of ['/', '//site-falso.com', 'http://inseguro.com', 'javascript:alert(1)', 'cardapio', '/com espaço']) {
      expect(isValidBannerHref(bad)).toBe(false);
    }
  });

  it('só fica no ar quando ativo e dentro do período', () => {
    const now = new Date('2026-12-01T12:00:00Z');
    expect(isBannerLive({ startsAt: null, endsAt: null }, now)).toBe(true);
    expect(isBannerLive({ isActive: false, startsAt: null, endsAt: null }, now)).toBe(false);
    expect(isBannerLive({ startsAt: '2026-12-02T00:00:00Z', endsAt: null }, now)).toBe(false);
    expect(isBannerLive({ startsAt: null, endsAt: '2026-12-01T12:00:00Z' }, now)).toBe(false);
    expect(isBannerLive({ startsAt: '2026-11-30T00:00:00Z', endsAt: '2026-12-31T00:00:00Z' }, now)).toBe(true);
  });

  it('celular usa a imagem própria ou, sem ela, a do computador', () => {
    expect(mobileImageOf({ imageUrl: '/a.webp', mobileImageUrl: '/b.webp' })).toBe('/b.webp');
    expect(mobileImageOf({ imageUrl: '/a.webp', mobileImageUrl: null })).toBe('/a.webp');
    expect(mobileImageOf({ imageUrl: null, mobileImageUrl: '' })).toBeNull();
  });

  it('texto alternativo nunca fica vazio', () => {
    expect(bannerAlt({ imageAlt: 'Pizza grande', title: 'Promo' })).toBe('Pizza grande');
    expect(bannerAlt({ imageAlt: '  ', title: 'Combo da família' })).toBe('Combo da família');
    expect(bannerAlt({ imageAlt: null, title: null })).toBe('Promoção do Alcinão');
  });

  it('subir e descer troca só com o vizinho e respeita as pontas', () => {
    const ids = ['a', 'b', 'c'];
    expect(moveInOrder(ids, 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveInOrder(ids, 'b', 1)).toEqual(['a', 'c', 'b']);
    expect(moveInOrder(ids, 'a', -1)).toEqual(ids);
    expect(moveInOrder(ids, 'c', 1)).toEqual(ids);
    expect(moveInOrder(ids, 'x', 1)).toEqual(ids);
  });

  it('avisa quando a imagem é pequena ou de formato muito diferente', () => {
    expect(ratioAdvice(1920, 700, 'desktop')).toBeNull();
    expect(ratioAdvice(1600, 600, 'desktop')).toBeNull();
    expect(ratioAdvice(800, 300, 'desktop')).toMatch(/pequena/);
    expect(ratioAdvice(1920, 1920, 'desktop')).toMatch(/enquadramento/);
    expect(ratioAdvice(1080, 1350, 'mobile')).toBeNull();
    expect(ratioAdvice(1920, 700, 'mobile')).toMatch(/enquadramento/);
    expect(ratioAdvice(0, 0, 'mobile')).toBeNull();
    expect(ratioAdvice(1101, 353, 'destaque')).toBeNull();
    expect(ratioAdvice(2000, 641, 'destaque')).toBeNull();
    expect(ratioAdvice(600, 192, 'destaque')).toMatch(/pequena/);
    expect(ratioAdvice(1080, 1350, 'destaque')).toMatch(/enquadramento/);
  });
});
