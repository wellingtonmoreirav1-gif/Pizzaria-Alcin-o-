import { Skeleton } from '@/components/ui/feedback';

/** Esqueleto da comanda: cabeçalho, total e pedidos. */
export default function Loading() {
  return (
    <div className="space-y-5" role="status" aria-busy="true">
      <span className="sr-only">Carregando a comanda…</span>
      <div className="flex justify-between gap-4">
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-20 w-44 rounded-2xl" />
      </div>
      <Skeleton className="h-36 rounded-2xl" />
      <Skeleton className="h-36 rounded-2xl" />
    </div>
  );
}
