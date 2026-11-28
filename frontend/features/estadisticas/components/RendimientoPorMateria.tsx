import { Card } from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import { formatoNumero } from '../formato';
import type { PanelEstadisticas } from '../types';

/** Promedio de cada materia del docente en el periodo elegido. */
export default function RendimientoPorMateria({
    materias,
    materiaSeleccionada,
    periodo,
}: {
    materias: PanelEstadisticas['por_materia'];
    materiaSeleccionada: number | null;
    periodo: string;
}) {
    return (
        <Card className="@container min-w-0 p-3 sm:p-5">
            <h2 className="text-sm font-semibold text-foreground">
                Rendimiento por materia
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
                Promedio de cada una de tus materias · {periodo}
            </p>

            {materias.length === 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">
                    Todavía no hay calificaciones en este periodo.
                </p>
            ) : (
                <ul className="mt-5 space-y-3">
                    {materias.map((materia) => {
                        const activa = materia.materia_id === materiaSeleccionada;
                        const ancho = Math.min(100, Math.max(0, materia.promedio ?? 0));

                        return (
                            <li
                                key={materia.materia_id}
                                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 @min-[440px]:grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto_auto]"
                            >
                                <span
                                    className={cn(
                                        'truncate text-xs',
                                        activa
                                            ? 'font-semibold text-foreground'
                                            : 'text-muted-foreground',
                                    )}
                                    title={materia.nombre}
                                >
                                    {materia.nombre}
                                </span>

                                <div
                                    className="col-span-2 row-start-2 h-5 overflow-hidden rounded bg-muted @min-[440px]:col-span-1 @min-[440px]:row-start-auto"
                                    role="img"
                                    aria-label={`${materia.nombre}: promedio ${formatoNumero(materia.promedio)} sobre 100`}
                                >
                                    <div
                                        className={cn(
                                            'h-full rounded',
                                            activa ? 'bg-primary' : 'bg-blue-300',
                                        )}
                                        style={{ width: `${ancho}%` }}
                                    />
                                </div>

                                <span className="w-8 text-right text-sm font-bold text-primary tabular-nums">
                                    {formatoNumero(materia.promedio)}
                                </span>
                                <span className="col-span-2 text-right text-xs text-muted-foreground @min-[440px]:col-span-1">
                                    n={materia.n}
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </Card>
    );
}
