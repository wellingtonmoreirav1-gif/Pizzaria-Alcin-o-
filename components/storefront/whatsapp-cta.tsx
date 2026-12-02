import Link from 'next/link';
import { ArrowRight, MessageCircle } from 'lucide-react';
import type { SiteSettings } from '@/types/settings';

/** Chamada final da página inicial: faixa Barbecue com brilho vermelho; o verde fica só no botão do WhatsApp. */
export function WhatsAppCta({ settings }: { settings: SiteSettings }) {
  const chat = `https://wa.me/${settings.whatsappNumber}?text=${encodeURIComponent('Olá! Vim pelo site do Alcinão.')}`;
  return (
    <section
      aria-labelledby="cta-whatsapp-titulo"
      className="bg-barbecue bg-[radial-gradient(ellipse_70%_100%_at_85%_0%,rgb(216_48_48/0.35),transparent_70%)] text-white"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between md:py-14">
        <div className="max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold">Pedido rápido</p>
          <h2 id="cta-whatsapp-titulo" className="mt-1 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Peça agora pelo <span className="italic text-gold">WhatsApp</span>
          </h2>
          <p className="mt-2 text-white/85">Monte seu pedido no site e envie para a equipe em poucos toques. Ficou com alguma dúvida? Chame a gente.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/cardapio"
            className="inline-flex h-12 items-center gap-2 rounded-2xl bg-brand-600 px-5 font-semibold text-white transition-colors hover:bg-brand-700"
          >
            Montar meu pedido <ArrowRight className="size-5" aria-hidden />
          </Link>
          <a
            href={chat}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-12 items-center gap-2 rounded-2xl bg-whatsapp-400 px-5 font-semibold text-whatsapp-950 transition-colors hover:bg-whatsapp-300"
          >
            <MessageCircle className="size-5" aria-hidden /> Falar no WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
