import Image from 'next/image';

/** Folha de manjericão desenhada (decoração; não é foto de produto). */
function Leaf({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 40" className={className} aria-hidden focusable="false">
      <path d="M2 22C14 4 40 0 62 12C46 32 20 38 2 22Z" fill="#3f8f3a" />
      <path d="M2 22C14 4 40 0 62 12C46 18 24 22 2 22Z" fill="#5aae4c" />
      <path d="M6 22C22 18 40 15 58 12" stroke="#2c6a29" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** Azeitona preta desenhada (decoração). */
function Olive({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 32" className={className} aria-hidden focusable="false">
      <ellipse cx="20" cy="16" rx="18" ry="14" fill="#151211" />
      <ellipse cx="13" cy="10" rx="5" ry="3" fill="#4a4440" />
    </svg>
  );
}

/**
 * Faixa logo abaixo da capa (inspirada na referência do dono): vermelho com a borda curva
 * embaixo e a pizza grande no meio, passando da faixa, com folhas e azeitonas em volta.
 * A foto é a "Foto da pizza" enviada em Painel → Fotos e logo (de preferência recortada, com
 * fundo transparente). Sem foto, mostra uma ilustração provisória marcada como tal.
 */
export function PizzaBand({ photoUrl }: { photoUrl: string | null }) {
  return (
    <section aria-label="Pizza do Alcinão" className="faixa relative isolate overflow-x-clip">
      {/* O vermelho termina antes do fim da seção: a pizza "sai" da faixa e pousa na página. */}
      <div className="curva-baixo absolute inset-x-0 top-0 bottom-[22%] -z-10 bg-brand-600" aria-hidden>
        <div className="absolute -left-40 -top-40 size-[30rem] rounded-full bg-brand-700/55" />
        <div className="absolute -right-32 top-1/4 size-[24rem] rounded-full bg-brand-500/35" />
      </div>
      <div className="mx-auto max-w-5xl px-4 pt-10 text-center sm:px-6 sm:pt-14">
        <p className="text-balance font-display text-2xl italic text-white sm:text-3xl">Pizza quentinha, direto do forno pra sua casa!</p>
        <div className="relative mx-auto mt-6 max-w-[46rem]">
          <Leaf className="absolute -left-2 top-[8%] w-14 -rotate-12 sm:-left-10 sm:w-24" />
          <Olive className="absolute left-[16%] -top-2 w-7 sm:w-10" />
          <Olive className="absolute -left-1 top-[40%] w-6 sm:w-8" />
          <Olive className="absolute right-[18%] -top-3 w-7 sm:w-9" />
          <Leaf className="absolute -right-2 top-[14%] w-14 rotate-[200deg] sm:-right-10 sm:w-24" />
          <Leaf className="absolute right-[24%] -top-6 w-10 rotate-[20deg] sm:w-14" />
          <div className="relative aspect-[800/520]">
            {photoUrl ? (
              <Image
                src={photoUrl}
                alt="Pizza do Alcinão"
                fill
                sizes="(max-width: 768px) 92vw, 736px"
                className="object-contain drop-shadow-[0_28px_40px_rgb(0_0_0/0.45)]"
              />
            ) : (
              <>
                <Image src="/hero/pizza-ilustrativa.svg" alt="" fill unoptimized sizes="736px" className="object-contain" />
                <span className="absolute bottom-[6%] left-1/2 -translate-x-1/2 rounded-full bg-black/65 px-3 py-1 text-xs font-semibold text-white">
                  Imagem ilustrativa
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
