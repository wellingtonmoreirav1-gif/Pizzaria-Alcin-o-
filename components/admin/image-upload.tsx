'use client';

import Image from 'next/image';
import { useRef, useState } from 'react';
import { ImageUp, Trash2 } from 'lucide-react';
import type { ImageFolder } from '@/lib/uploads';
import { Button } from '@/components/ui/button';
import { useImageUpload } from './use-image-upload';

/**
 * Envio de imagem direto para o Supabase Storage (bucket "catalog") com a sessão
 * do usuário. As políticas do Storage só permitem gerente/administrador.
 * O campo oculto `name` recebe a URL pública para ser salva pelo formulário.
 */
export function ImageUpload({ name, folder, defaultUrl, label = 'Imagem' }: { name: string; folder: ImageFolder; defaultUrl: string | null; label?: string }) {
  const [url, setUrl] = useState(defaultUrl ?? '');
  const [sent, setSent] = useState(false);
  const { upload, busy, error } = useImageUpload(folder);
  const input = useRef<HTMLInputElement>(null);
  const status = error ?? (sent ? 'Imagem enviada. Clique em Salvar para aplicar.' : null);

  async function onFile(file: File) {
    setSent(false);
    const result = await upload(file);
    if (result) {
      setUrl(result.url);
      setSent(true);
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-xs font-semibold text-ink-800">{label}</p>
      <input type="hidden" name={name} value={url} />
      <div className="flex items-center gap-3">
        <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-mist">
          {url ? (
            <Image src={url} alt="Prévia" fill sizes="96px" className="object-cover" />
          ) : (
            <span className="grid size-full place-items-center text-xs text-muted">Sem imagem</span>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <input
            ref={input}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
              e.target.value = '';
            }}
            aria-label={`Enviar ${label.toLowerCase()}`}
          />
          <Button type="button" variant="outline" size="sm" loading={busy} onClick={() => input.current?.click()}>
            <ImageUp className="size-4" aria-hidden /> {url ? 'Substituir' : 'Enviar'}
          </Button>
          {url ? (
            <Button type="button" variant="ghost" size="sm" onClick={() => setUrl('')}>
              <Trash2 className="size-4" aria-hidden /> Remover
            </Button>
          ) : null}
        </div>
      </div>
      <p className="text-xs text-muted">JPG, PNG, WebP ou AVIF até 5 MB. Fotos grandes são reduzidas automaticamente.</p>
      {status ? (
        <p className="text-xs font-medium" role="status">
          {status}
        </p>
      ) : null}
    </div>
  );
}
