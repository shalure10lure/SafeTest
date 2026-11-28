import { Check } from 'lucide-react';

import { Card, CardHeader } from '@/components/ui/Card';
import LinkButton from '@/components/ui/LinkButton';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/constants/routes';
import type { ExamenBorrador } from '../types';

/** Pasos del asistente "Crear evaluación". */
const PASOS = ['Información', 'Preguntas', 'Config.', 'Asignación', 'Resumen'];

/** Ruta del asistente para cada paso, para "Continuar editando". */
function rutaDelPaso(id: number, paso: ExamenBorrador['pasoActual']): string {
    switch (paso) {
        case 1:
            return ROUTES.docente.evaluacionEditar(id);
        case 2:
            return ROUTES.docente.evaluacionPreguntas(id);
        case 3:
            return ROUTES.docente.evaluacionConfiguracion(id);
        case 4:
            return ROUTES.docente.evaluacionAsignacion(id);
        default:
            return ROUTES.docente.evaluacionResumen(id);
    }
}

/** Muestra la evaluación en borrador más reciente y en qué paso quedó. */
export default function ExamenBorradorCard({
    borrador,
}: {
    borrador: ExamenBorrador;
}) {
    return (
        <Card className="@container min-w-0 p-4 sm:p-5">
            <CardHeader titulo="Examen en borrador" descripcion={borrador.titulo} />

            <ol
                className="mt-4 grid grid-cols-1 gap-2 @min-[340px]:grid-cols-5 @min-[340px]:gap-1"
                aria-label="Progreso de la evaluación"
            >
                {PASOS.map((nombre, indice) => {
                    const numero = indice + 1;
                    const completado = numero < borrador.pasoActual;
                    const actual = numero === borrador.pasoActual;

                    return (
                        <li
                            key={nombre}
                            aria-current={actual ? 'step' : undefined}
                            className="flex min-w-0 items-center gap-2 @min-[340px]:flex-col @min-[340px]:gap-1 @min-[340px]:text-center"
                        >
                            <span
                                className={cn(
                                    'flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
                                    completado &&
                                        'border-primary bg-primary text-primary-foreground',
                                    actual &&
                                        'border-primary bg-secondary text-primary ring-2 ring-primary/15',
                                    !completado &&
                                        !actual &&
                                        'border-border bg-muted text-muted-foreground',
                                )}
                            >
                                {completado ? (
                                    <Check className="size-4" aria-hidden="true" />
                                ) : (
                                    numero
                                )}
                            </span>
                            <span
                                className={cn(
                                    'min-w-0 break-words text-xs @min-[340px]:text-[10px]',
                                    actual
                                        ? 'font-semibold text-primary'
                                        : 'text-muted-foreground',
                                )}
                                title={nombre}
                            >
                                {nombre}
                            </span>
                        </li>
                    );
                })}
            </ol>

            <p className="mt-4 rounded-lg bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
                Paso actual: {borrador.descripcionPaso}
            </p>

            <LinkButton
                href={rutaDelPaso(borrador.id, borrador.pasoActual)}
                variante="primaria"
                className="mt-3 min-h-11 w-full"
            >
                Continuar editando
            </LinkButton>
        </Card>
    );
}
