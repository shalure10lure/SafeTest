'use client';

import Link from 'next/link';
import { ArrowRight, FileText, RotateCw } from 'lucide-react';

import { clasesTile } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import { cn } from '@/lib/utils';

import {
    formatearFecha,
    formatearTamano,
    formatoDeArchivo,
} from '../formato';
import type { Material } from '../types';
import {
    BadgeAutorizacion,
    BadgeEstado,
    BadgeExtraccion,
    tonoFormato,
} from './EstadoMaterial';

interface MaterialListProps {
    materiales: Material[];
    isLoading: boolean;
    error: string | null;
    hayFiltros: boolean;
    onLimpiarFiltros: () => void;
    onReintentar: () => void;
}

function MaterialCard({ material }: { material: Material }) {
    const formato = formatoDeArchivo(
        material.nombre_archivo,
        material.mime_type,
    );
    const caracteres = material.estado_extraccion.caracteres;

    return (
        <article className="flex min-w-0 flex-col rounded-xl border border-border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
            <div className="flex items-start gap-3">
                <span
                    className={cn(
                        'flex size-11 shrink-0 flex-col items-center justify-center rounded-lg text-[10px] font-bold',
                        clasesTile(tonoFormato(formato)),
                    )}
                    aria-hidden="true"
                >
                    {formato ?? <FileText className="size-4" />}
                </span>

                <div className="min-w-0 flex-1">
                    <h3
                        className="break-words font-semibold text-foreground"
                        title={material.titulo}
                    >
                        {material.titulo}
                    </h3>

                    <p
                        className="mt-0.5 break-words text-xs text-muted-foreground"
                        title={[
                            material.materia,
                            material.tema,
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    >
                        {material.materia ?? 'Materia no disponible'}
                        {material.tema ? ` · ${material.tema}` : ''}
                    </p>
                </div>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div className="min-w-0">
                    <dt className="text-muted-foreground">Archivo</dt>
                    <dd
                        className="break-all font-medium text-foreground"
                        title={material.nombre_archivo}
                    >
                        {material.nombre_archivo}
                    </dd>
                </div>

                <div>
                    <dt className="text-muted-foreground">Tamaño</dt>
                    <dd className="font-medium text-foreground">
                        {formatearTamano(material.tamano_bytes)}
                    </dd>
                </div>

                <div>
                    <dt className="text-muted-foreground">Subido</dt>
                    <dd className="font-medium text-foreground">
                        {formatearFecha(material.fecha_subida)}
                    </dd>
                </div>

                <div>
                    <dt className="text-muted-foreground">Texto</dt>
                    <dd className="font-medium text-foreground">
                        {caracteres.toLocaleString('es-EC')} caracteres
                    </dd>
                </div>
            </dl>

            <div className="my-4 flex flex-wrap gap-1.5">
                <BadgeExtraccion
                    estado={material.estado_extraccion.estado}
                />
                <BadgeAutorizacion autorizado={material.autorizado_ia} />
                {!material.activo && <BadgeEstado activo={false} />}
            </div>

            <Link
                href={ROUTES.docente.materialDetalle(material.material_id)}
                className="mt-auto inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-lg border border-border bg-card text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
                Ver detalle
                <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
        </article>
    );
}

export default function MaterialList({
    materiales,
    isLoading,
    error,
    hayFiltros,
    onLimpiarFiltros,
    onReintentar,
}: MaterialListProps) {
    if (isLoading && materiales.length === 0) {
        return (
            <div
                className="grid min-w-0 gap-3 @min-[520px]:grid-cols-2 @min-[900px]:grid-cols-3"
                aria-busy="true"
            >
                <span className="sr-only">Cargando materiales...</span>

                {[0, 1, 2].map((indice) => (
                    <div
                        key={indice}
                        className="h-60 motion-safe:animate-pulse rounded-xl border border-border bg-card"
                    />
                ))}
            </div>
        );
    }

    if (error) {
        return (
            <div
                role="alert"
                className="flex flex-col items-start gap-3 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-5 text-sm text-red-700 dark:text-red-300"
            >
                <p>{error}</p>

                <button
                    type="button"
                    onClick={onReintentar}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-card px-3.5 font-medium text-red-700 dark:text-red-300 transition-colors hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                >
                    <RotateCw className="size-4" aria-hidden="true" />
                    Reintentar
                </button>
            </div>
        );
    }

    if (materiales.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-input bg-card p-8 text-center">
                <p className="font-medium text-foreground">
                    {hayFiltros
                        ? 'Ningún material coincide con los filtros.'
                        : 'Todavía no has subido materiales.'}
                </p>

                <p className="mt-1 text-sm text-muted-foreground">
                    {hayFiltros
                        ? 'Prueba con otros criterios o limpia los filtros.'
                        : 'Sube un PDF, TXT o DOCX para usarlo en la generación de preguntas.'}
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
                        href={ROUTES.docente.materialNuevo}
                        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                        Subir material
                    </Link>
                )}
            </div>
        );
    }

    return (
        <div
            className={cn(
                'grid min-w-0 gap-3 @min-[520px]:grid-cols-2 @min-[900px]:grid-cols-3',
                isLoading && 'opacity-60',
            )}
            aria-busy={isLoading}
        >
            {materiales.map((material) => (
                <MaterialCard
                    key={material.material_id}
                    material={material}
                />
            ))}
        </div>
    );
}


