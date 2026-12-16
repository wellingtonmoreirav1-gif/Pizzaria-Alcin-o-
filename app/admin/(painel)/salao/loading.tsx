import { Skeleton } from '@/components/ui/feedback';

/** Esqueleto do salão: título, faixa da impressão e grade de mesas. */
export default function Loading() {
  return (
    <div className="space-y-5" role="status" aria-busy="true">
      <span className="sr-only">Carregando o salão…</span>
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-20 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-36 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
