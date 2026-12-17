import { Skeleton } from '@/components/ui/feedback';

/** Esqueleto do recibo da conta. */
export default function Loading() {
  return (
    <div className="space-y-5" role="status" aria-busy="true">
      <span className="sr-only">Carregando a conta…</span>
      <Skeleton className="h-10 w-48" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-56 rounded-2xl" />
      </div>
    </div>
  );
}
