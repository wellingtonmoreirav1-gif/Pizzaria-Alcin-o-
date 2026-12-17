import { Skeleton } from '@/components/ui/feedback';

/** Esqueleto do histórico: título, seletor do dia, resumo e lista. */
export default function Loading() {
  return (
    <div className="space-y-5" role="status" aria-busy="true">
      <span className="sr-only">Carregando as contas…</span>
      <Skeleton className="h-10 w-56" />
      <Skeleton className="h-11 w-72 rounded-xl" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-64 rounded-2xl" />
    </div>
  );
}
