import { ClipboardList } from 'lucide-react';
import { Badge, Card, CardHeader, type Tono } from '@/components/ui/Card';
import LinkButton from '@/components/ui/LinkButton';
import { ROUTES } from '@/constants/routes';
import type { EstadoEvaluacion, EvaluacionResumen } from '../types';

const ESTADOS: Record<EstadoEvaluacion, { label: string; tono: Tono }> = {
    disponible: { label: 'Disponible', tono: 'blue' },
    borrador: { label: 'Borrador', tono: 'slate' },
    pendiente: { label: 'Pendiente', tono: 'amber' },
    finalizada: { label: 'Finalizada', tono: 'emerald' },
};

const MESES = [
    'ene', 'feb', 'mar', 'abr', 'may', 'jun',
    'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

/** "2026-09-20" -> "20 sep" (sin pasar por Date para evitar desfases de zona horaria). */
function formatearFecha(iso: string | null): string {
    if (!iso) return 'Sin fecha';

    const [, mes, dia] = iso.split('-').map(Number);
    return `${dia} ${MESES[mes - 1] ?? ''}`.trim();
}

export default function EvaluacionesRecientes({
    evaluaciones,
}: {
    evaluaciones: EvaluacionResumen[];
}) {
    return (
        <Card className="@container min-w-0 p-4 sm:p-5">
            <CardHeader
                titulo="Mis evaluaciones"
                descripcion="Evaluaciones activas y en preparación"
                accion={
                    <LinkButton
                        href={ROUTES.docente.evaluaciones}
                        className="min-h-10 px-3 text-xs"
                    >
                        Ver todas
                    </LinkButton>
                }
            />

            {evaluaciones.length === 0 ? (
                <p className="mt-4 rounded-lg border border-dashed border-border bg-muted/40 p-4 text-sm leading-relaxed text-muted-foreground">
                    Aún no tienes evaluaciones activas ni en preparación. Pulsa{' '}
                    <strong>Crear evaluación</strong> en el menú para empezar.
                </p>
            ) : (
                <ul className="mt-3 divide-y divide-border">
                    {evaluaciones.map((evaluacion) => {
                        const estado = ESTADOS[evaluacion.estado];

                        return (
                            <li
                                key={evaluacion.id}
                                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-3"
                            >
                                <div className="flex min-w-0 flex-1 basis-40 items-start gap-3">
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary" aria-hidden="true"><ClipboardList className="size-4" /></span>
                                    <div className="min-w-0 flex-1">
                                    <p className="break-words text-sm font-medium text-card-foreground">
                                        {evaluacion.titulo}
                                    </p>
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        {formatearFecha(evaluacion.fecha)} ·{' '}
                                        {evaluacion.estudiantes}{' '}
                                        {evaluacion.estudiantes === 1
                                            ? 'estudiante'
                                            : 'estudiantes'}
                                    </p>
                                </div>
                                </div>

                                <Badge tono={estado.tono} className="shrink-0">{estado.label}</Badge>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}
