import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import type { Evaluacion } from '../types';

function Contador({
    etiqueta,
    valor,
    color,
}: {
    etiqueta: string;
    valor: number;
    color: string;
}) {
    return (
        <Card className="min-w-0 p-4 shadow-sm">
            <p className="text-xs text-slate-500 dark:text-slate-400">{etiqueta}</p>
            <p className={cn('mt-1 text-3xl font-bold tabular-nums', color)}>
                {valor}
            </p>
        </Card>
    );
}

export default function ResumenEvaluaciones({
    evaluaciones,
}: {
    evaluaciones: Evaluacion[];
}) {
    const publicadas = evaluaciones.filter((e) => e.estado === 'publicado').length;
    const borradores = evaluaciones.filter((e) => e.estado === 'borrador').length;

    // Completadas y Pendientes se agregan cuando exista el flujo de publicar.
    return (
        <div className="grid grid-cols-1 gap-3 @min-[360px]:grid-cols-2">
            <Contador etiqueta="Publicadas" valor={publicadas} color="text-blue-600 dark:text-blue-400" />
            <Contador etiqueta="Borradores" valor={borradores} color="text-slate-500 dark:text-slate-400" />
        </div>
    );
}

