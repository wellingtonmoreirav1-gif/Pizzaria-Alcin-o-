/**
 * Imprime um documento HTML pela impressora padrão do computador, sem abrir outra aba
 * (moldura invisível). Com o navegador aberto em modo de impressão direta
 * (--kiosk-printing), não aparece nenhuma janela: o papel sai sozinho.
 */
export function printHtml(html: string): Promise<void> {
  return new Promise((resolve) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0', opacity: '0' });
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      // Dá tempo de o navegador mandar o papel para a fila antes de tirar a moldura.
      setTimeout(() => frame.remove(), 2000);
      resolve();
    };
    frame.onload = () => {
      const win = frame.contentWindow;
      if (!win) return finish();
      win.addEventListener('afterprint', finish);
      win.focus();
      win.print();
      // print() pode voltar antes do "afterprint" (impressão direta): segue a fila mesmo assim.
      setTimeout(finish, 1500);
    };
    frame.srcdoc = html;
    document.body.appendChild(frame);
  });
}
