import { Skeleton } from '@/components/ui/feedback';

/** Esqueleto da grade de mesas (mesmo formato dos cartões). */
export default function Loading() {
  return (
    <div className="space-y-5" role="status" aria-busy="true">
      <span className="sr-only">Carregando as mesas…</span>
      <Skeleton className="h-9 w-32" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-32 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
