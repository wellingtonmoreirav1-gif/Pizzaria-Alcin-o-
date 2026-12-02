'use client';

import { useState } from 'react';
import { getBrowserClient } from '@/lib/supabase/browser';
import { storagePath, validateImage, type ImageFolder } from '@/lib/uploads';

/** Reduz e converte para WebP no navegador (fotos mais leves para o celular), sem cortar nem esticar. */
async function compress(file: File, maxSide: number): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  if (file.type === 'image/avif' || (scale === 1 && file.size < 400 * 1024)) return { blob: file, width, height };
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob>((resolve) => canvas.toBlob((b) => resolve(b ?? file), 'image/webp', 0.86));
  return { blob, width, height };
}

export interface UploadedImage {
  url: string;
  width: number;
  height: number;
}

/**
 * Envio de imagem direto para o Supabase Storage (bucket "catalog") com a sessão do usuário.
 * As políticas do Storage só permitem gerente/administrador. A imagem fica guardada de vez
 * no Storage (não só no navegador); a URL pública volta para ser salva pelo formulário.
 */
export function useImageUpload(folder: ImageFolder, maxSide = 1600) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File): Promise<UploadedImage | null> {
    setError(null);
    const header = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const problem = validateImage(file, header);
    if (problem) {
      setError(problem);
      return null;
    }
    setBusy(true);
    try {
      const { blob, width, height } = await compress(file, maxSide);
      const type = blob.type || file.type;
      const path = storagePath(folder, file.name, type);
      const supabase = getBrowserClient();
      const { error: uploadError } = await supabase.storage.from('catalog').upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from('catalog').getPublicUrl(path);
      return { url: data.publicUrl, width, height };
    } catch {
      setError('Falha no envio. Verifique sua conexão e se o Storage está configurado (veja o README).');
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { upload, busy, error, setError };
}
