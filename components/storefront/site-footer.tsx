import Link from 'next/link';
import { MapPin, MessageCircle } from 'lucide-react';
import { getOperation } from '@/lib/catalog/queries';
import { formatBrazilPhone } from '@/lib/phone';
import { BrandLogo } from './brand-logo';
import { HoursList } from './hours-list';
import { CurvedEdge } from './curved-edge';

export async function SiteFooter() {
  const { data } = await getOperation();
  const s = data.settings;
  const phone = s.whatsappNumber.startsWith('55') ? s.whatsappNumber.slice(2) : s.whatsappNumber;
  return (
    // Faixa vermelha com borda curva em cima (igual nos dois temas). Na página inicial vem logo
    // depois da chamada do WhatsApp: aí não tem curva nem espaço, para não abrir uma tira entre as faixas.
    <footer className="faixa relative mt-20 bg-brand-700 text-white [main:has(#cta-whatsapp-titulo)+&]:mt-0">
      <CurvedEdge side="top" className="[main:has(#cta-whatsapp-titulo)+footer_&]:hidden" />
      <div className="relative pt-10 sm:pt-16 lg:pt-20 [main:has(#cta-whatsapp-titulo)+footer_&]:pt-0">
        <div className="mx-auto max-w-7xl px-4 pt-6 text-center sm:px-6 sm:pt-8">
          <p className="font-display text-2xl italic text-white/90 sm:text-3xl">Peça pelo WhatsApp</p>
          <a
            href={`https://wa.me/${s.whatsappNumber}`}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-flex items-center gap-3 font-display text-4xl font-bold tracking-tight tabular-nums underline-offset-8 hover:underline sm:text-6xl"
          >
            <MessageCircle className="size-8 shrink-0 sm:size-11" aria-hidden /> {formatBrazilPhone(phone)}
          </a>
        </div>
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr]">
          <div className="space-y-4">
            <BrandLogo logoUrl={s.logoUrl} name={s.businessName} tone="light" size="lg" />
            <p className="max-w-sm text-sm leading-relaxed text-white/85">
              {s.businessName}. Pizzas, lanches, petiscos e pratos da casa em {s.city ?? 'São Bento'}
              {s.state ? `/${s.state}` : ''}.
            </p>
            <p className="flex items-start gap-2 text-sm text-white/80">
              <MapPin className="mt-0.5 size-4 shrink-0 text-white" aria-hidden />
              <span>
                {s.addressLine}
                {s.city ? `, ${s.city}` : ''}
                {s.state ? ` – ${s.state}` : ''}
                {s.referencePoint ? (
                  <>
                    <br />
                    <span className="text-white/75">{s.referencePoint}</span>
                  </>
                ) : null}
              </span>
            </p>
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold">Horário de funcionamento</h2>
            <HoursList hours={data.hours.hours} tone="light" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold">Links</h2>
            <ul className="mt-3 space-y-2 text-sm text-white/85">
              <li>
                <Link href="/cardapio" className="hover:text-white">
                  Cardápio completo
                </Link>
              </li>
              <li>
                <Link href="/favoritos" className="hover:text-white">
                  Favoritos
                </Link>
              </li>
              <li>
                <Link href="/conta" className="hover:text-white">
                  Minha conta e pedidos
                </Link>
              </li>
              <li>
                <Link href="/privacidade" className="hover:text-white">
                  Política de privacidade
                </Link>
              </li>
              <li>
                <Link href="/termos" className="hover:text-white">
                  Termos de uso
                </Link>
              </li>
              <li>
                <Link href="/admin" className="text-white/90 hover:text-white">
                  Área da equipe
                </Link>
              </li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/20 px-4 py-5 text-center text-xs text-white/75">
          © {s.businessName}. Pedidos confirmados pela equipe via WhatsApp.
        </div>
      </div>
    </footer>
  );
}
