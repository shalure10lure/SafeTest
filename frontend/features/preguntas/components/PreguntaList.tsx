'use client';

import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';

import { Badge } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import { infoTipoPregunta } from '@/features/evaluaciones/tipos-pregunta';
import { cn } from '@/lib/utils';

import { formatearFecha, formatearPuntos } from '../formato';
import type { Pregunta } from '../types';

interface PreguntaListProps {
    preguntas: Pregunta[];
    isLoading: boolean;
    isDeleting?: boolean;
    error: string | null;
    hayFiltros: boolean;
    onLimpiarFiltros: () => void;
    onEliminar: (id: number) => void;
}

export default function PreguntaList({
    preguntas,
    isLoading,
    isDeleting = false,
    error,
    hayFiltros,
    onLimpiarFiltros,
    onEliminar,
}: PreguntaListProps) {
    if (isLoading && preguntas.length === 0) {
        return (
            <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
                Cargando preguntas...
            </div>
        );
    }

    if (error) {
        return (
            <div
                role="alert"
                className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-red-700 dark:text-red-300"
            >
                {error}
            </div>
        );
    }

    if (preguntas.length === 0) {
        return (
            <div className="rounded-lg border border-dashed border-input bg-card p-8 text-center">
                <p className="font-medium text-foreground">
                    {hayFiltros
                        ? 'Ninguna pregunta coincide con los filtros.'
                        : 'Todavía no tienes preguntas.'}
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                    {hayFiltros
                        ? 'Prueba con otros criterios o limpia los filtros.'
                        : 'Crea una pregunta para comenzar tu banco de preguntas.'}
                </p>

                {hayFiltros ? (
                    <button
                        type="button"
                        onClick={onLimpiarFiltros}
                        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                        Limpiar filtros
                    </button>
                ) : (
                    <Link
                        href={ROUTES.docente.preguntaNueva}
                        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                        Crear pregunta
                    </Link>
                )}
            </div>
        );
    }

    return (
        <div className="@container min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="min-w-0 overflow-x-auto">
                <table
                    className={cn(
                        'block w-full text-left text-sm @min-[900px]:table @min-[900px]:min-w-[880px]',
                        isLoading && 'opacity-60',
                    )}
                    role="table"
                    aria-busy={isLoading || isDeleting}
                >
                    <thead role="rowgroup" className="sr-only @min-[900px]:not-sr-only @min-[900px]:table-header-group border-b border-border bg-muted text-[11px] tracking-wide text-muted-foreground uppercase">
                        <tr role="row">
                            <th role="columnheader" scope="col" className="px-4 py-3 font-semibold">
                                Pregunta
                            </th>
                            <th role="columnheader" scope="col" className="px-4 py-3 font-semibold">
                                Materia
                            </th>
                            <th role="columnheader" scope="col" className="px-4 py-3 font-semibold">
                                Tema
                            </th>
                            <th role="columnheader" scope="col" className="px-4 py-3 font-semibold">
                                Tipo
                            </th>
                            <th role="columnheader" scope="col" className="px-4 py-3 font-semibold">
                                Fecha
                            </th>
                            <th role="columnheader" scope="col" className="px-4 py-3 font-semibold">
                                Acciones
                            </th>
                        </tr>
                    </thead>

                    <tbody role="rowgroup" className="block divide-y divide-border @min-[900px]:table-row-group">
                        {preguntas.map((pregunta) => {
                            const tipo = infoTipoPregunta(
                                pregunta.tipo_respuesta,
                            );

                            return (
                                <tr
                                    key={pregunta.pregunta_id}
                                    role="row"
                                    className="grid min-w-0 grid-cols-1 gap-2 p-3 @min-[480px]:grid-cols-2 @min-[900px]:table-row @min-[900px]:p-0 transition-colors hover:bg-muted/70"
                                >
                                    <td role="cell" className="block min-w-0 @min-[480px]:col-span-2 @min-[900px]:table-cell @min-[900px]:max-w-[320px] @min-[900px]:px-4 @min-[900px]:py-3 align-top">
                                        <p
                                            className="break-words font-medium @min-[900px]:line-clamp-2 text-foreground"
                                            title={pregunta.enunciado}
                                        >
                                            {pregunta.enunciado}
                                        </p>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Puntaje de la pregunta:{' '}
                                            <span
                                                className="font-medium text-foreground"
                                                title="Suma de los puntajes máximos de sus incisos"
                                            >
                                                {formatearPuntos(pregunta.puntos)}{' '}
                                                pts
                                            </span>
                                        </p>
                                    </td>

                                    <td role="cell" className="block min-w-0 break-words text-muted-foreground @min-[900px]:table-cell @min-[900px]:px-4 @min-[900px]:py-3 align-top">
                                        <span className="block text-xs font-semibold text-foreground @min-[900px]:hidden">Materia</span>
                                        {pregunta.materia?.nombre ?? '—'}
                                    </td>

                                    <td role="cell" className="block min-w-0 break-words text-muted-foreground @min-[900px]:table-cell @min-[900px]:px-4 @min-[900px]:py-3 align-top">
                                        <span className="block text-xs font-semibold text-foreground @min-[900px]:hidden">Tema</span>
                                        {pregunta.tema?.nombre_tema ?? '—'}
                                    </td>

                                    <td role="cell" className="block min-w-0 @min-[900px]:table-cell @min-[900px]:px-4 @min-[900px]:py-3 align-top">
                                        <Badge
                                            tono="blue"
                                            className="max-w-full whitespace-normal"
                                        >
                                            {tipo.label}
                                        </Badge>
                                    </td>

                                    <td role="cell" className="block min-w-0 text-muted-foreground @min-[900px]:table-cell @min-[900px]:whitespace-nowrap @min-[900px]:px-4 @min-[900px]:py-3 align-top">
                                        <span className="block text-xs font-semibold text-foreground @min-[900px]:hidden">Fecha</span>
                                        {formatearFecha(pregunta.creado_en)}
                                    </td>

                                    <td role="cell" className="block min-w-0 @min-[900px]:table-cell @min-[900px]:px-4 @min-[900px]:py-3 align-top">
                                        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2 @min-[900px]:border-0 @min-[900px]:pt-0">
                                            <Link
                                                href={ROUTES.docente.preguntaEditar(
                                                    pregunta.pregunta_id,
                                                )}
                                                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                                            >
                                                <Pencil
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                Editar
                                            </Link>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    onEliminar(
                                                        pregunta.pregunta_id,
                                                    )
                                                }
                                                disabled={isDeleting}
                                                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-card px-2.5 text-xs font-medium text-red-600 dark:text-red-400 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                                            >
                                                <Trash2
                                                    className="size-3.5"
                                                    aria-hidden="true"
                                                />
                                                Eliminar
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}


