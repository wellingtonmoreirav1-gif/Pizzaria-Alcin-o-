/**
 * Trava a rolagem da página enquanto uma janela está aberta, sem fazê-la pular para o topo.
 *
 * `overflow: hidden` no <html> não serve no Safari do iPhone: a página volta para o topo e o
 * que é fixo na tela (carrinho, janela do pedido) aparece deslocado para cima. Aqui o corpo da
 * página fica fixo na mesma posição em que estava e, ao fechar a última janela, a rolagem volta
 * exatamente para onde o cliente estava. Várias janelas abertas ao mesmo tempo (ex.: carrinho e
 * produto) compartilham a mesma trava.
 */
let locks = 0;
let saved: { y: number; style: string | null } | null = null;

export function lockScroll(): () => void {
  if (typeof document === 'undefined') return () => {};
  if (locks === 0) {
    const body = document.body;
    const y = window.scrollY;
    // No computador, compensa a barra de rolagem que some (o conteúdo não "pula" de lado).
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    saved = { y, style: body.getAttribute('style') };
    body.style.position = 'fixed';
    body.style.top = `-${y}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
  }
  locks += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks -= 1;
    if (locks > 0 || !saved) return;
    const { y, style } = saved;
    saved = null;
    if (style === null) document.body.removeAttribute('style');
    else document.body.setAttribute('style', style);
    // "instant": o site usa rolagem suave, que aqui faria a página deslizar do topo até o lugar.
    window.scrollTo({ top: y, left: 0, behavior: 'instant' });
  };
}
