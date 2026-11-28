import { Card } from '@/components/ui/Card';

/** Esqueleto gris que ocupa el mismo lugar que el inicio mientras carga. */
export default function SkeletonInicio() {
    return (
        <div className="min-w-0 space-y-4" role="status" aria-label="Cargando tu resumen">
            <div className="grid grid-cols-1 gap-3 @min-[440px]:grid-cols-2 @min-[880px]:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                    <Card key={i} className="h-24 motion-safe:animate-pulse bg-muted" />
                ))}
            </div>
            <div className="grid grid-cols-1 gap-4 @min-[880px]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <div className="min-w-0 space-y-4">
                    <Card className="h-56 motion-safe:animate-pulse bg-muted" />
                    <Card className="h-56 motion-safe:animate-pulse bg-muted" />
                </div>
                <div className="min-w-0 space-y-4">
                    <Card className="h-48 motion-safe:animate-pulse bg-muted" />
                    <Card className="h-64 motion-safe:animate-pulse bg-muted" />
                </div>
            </div>
        </div>
    );
}
