import { Skeleton } from '@/components/ui/feedback';

/** Esqueleto das três colunas da cozinha. */
export default function Loading() {
  return (
    <div className="grid gap-4 lg:grid-cols-3" role="status" aria-busy="true">
      <span className="sr-only">Carregando os pedidos…</span>
      {Array.from({ length: 3 }, (_, col) => (
        <div key={col} className="space-y-3">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-44 rounded-2xl" />
          <Skeleton className="h-32 rounded-2xl" />
        </div>
      ))}
    </div>
  );
}
