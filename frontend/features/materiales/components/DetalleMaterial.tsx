'use client';

import Link from 'next/link';
import {
    AlertTriangle,
    ArrowLeft,
    CheckCircle2,
    FileText,
    Loader2,
    Trash2,
} from 'lucide-react';

import { Card, CardHeader } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';

import {
    explicacionExtraccion,
    formatearFecha,
    formatearTamano,
    formatoDeArchivo,
} from '../formato';
import type { AccionMaterial } from '../hooks/useMaterialDetalle';
import type {
    EstadoExtraccionDetalle,
    Material,
} from '../types';
import AutorizacionMaterial from './AutorizacionMaterial';
import SugerenciaTemasMaterial from './SugerenciaTemasMaterial';
import {
    BadgeAutorizacion,
    BadgeEstado,
    BadgeExtraccion,
} from './EstadoMaterial';

interface DetalleMaterialProps {
    material: Material;
    extraccion: EstadoExtraccionDetalle | null;
    accion: AccionMaterial;
    errorAccion: string | null;
    codigoErrorAccion: number | null;
    origenErrorAccion: 'autorizacion' | 'eliminacion' | null;
    mensaje: string | null;
    onLimpiarMensajes: () => void;
    onAutorizar: () => void;
    onRevocar: () => void;
    onEliminar: () => void;
}

export default function DetalleMaterial({
    material,
    extraccion,
    accion,
    errorAccion,
    codigoErrorAccion,
    origenErrorAccion,
    mensaje,
    onLimpiarMensajes,
    onAutorizar,
    onRevocar,
    onEliminar,
}: DetalleMaterialProps) {
    const formato = formatoDeArchivo(
        material.nombre_archivo,
        material.mime_type,
    );
    const cargandoAutorizacion =
        accion === 'autorizando' || accion === 'revocando';
    const eliminando = accion === 'eliminando';
    const estadoExtraccion =
        extraccion?.estado ?? material.estado_extraccion.estado;
    const caracteres =
        extraccion?.caracteres ?? material.estado_extraccion.caracteres;
    const errorConflicto =
        origenErrorAccion === 'eliminacion' && codigoErrorAccion === 409;

    return (
        <div className="space-y-4">
            <Link
                href={ROUTES.docente.materiales}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
            >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Volver a materiales
            </Link>

            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h1 className="text-xl font-semibold break-words text-foreground">
                        {material.titulo}
                    </h1>

                    <p className="mt-1 text-sm text-muted-foreground">
                        {material.materia ?? 'Materia no disponible'}
                        {material.tema ? ` · ${material.tema}` : ''}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1.5">
                        <BadgeExtraccion estado={estadoExtraccion} />
                        <BadgeAutorizacion
                            autorizado={material.autorizado_ia}
                        />
                        <BadgeEstado activo={material.activo} />
                    </div>
                </div>
            </div>

            {mensaje && (
                <div
                    role="status"
                    className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-800 dark:text-emerald-100"
                >
                    <p className="flex items-start gap-2">
                        <CheckCircle2
                            className="mt-0.5 size-4 shrink-0"
                            aria-hidden="true"
                        />
                        {mensaje}
                    </p>

                    <button
                        type="button"
                        onClick={onLimpiarMensajes}
                        className="shrink-0 font-medium underline hover:text-emerald-950"
                    >
                        Cerrar
                    </button>
                </div>
            )}

            <div className="grid gap-4 @min-[850px]:grid-cols-3">
                <Card className="min-w-0 p-4 sm:p-5 @min-[850px]:col-span-2">
                    <CardHeader
                        titulo="Información del archivo"
                        descripcion="Datos del documento y resultado del procesamiento."
                    />

                    <dl className="mt-4 grid gap-4 text-sm @min-[480px]:grid-cols-2">
                        <div className="min-w-0">
                            <dt className="text-muted-foreground">Archivo</dt>
                            <dd
                                className="mt-0.5 break-all font-medium text-foreground"
                                title={material.nombre_archivo}
                            >
                                {material.nombre_archivo}
                            </dd>
                        </div>

                        <div>
                            <dt className="text-muted-foreground">Formato</dt>
                            <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-foreground">
                                <FileText
                                    className="size-4 text-muted-foreground"
                                    aria-hidden="true"
                                />
                                {formato ?? 'Desconocido'}
                            </dd>
                        </div>

                        <div>
                            <dt className="text-muted-foreground">Tamaño</dt>
                            <dd className="mt-0.5 font-medium text-foreground">
                                {formatearTamano(material.tamano_bytes)}
                            </dd>
                        </div>

                        <div>
                            <dt className="text-muted-foreground">
                                Fecha de subida
                            </dt>
                            <dd className="mt-0.5 font-medium text-foreground">
                                {formatearFecha(material.fecha_subida)}
                            </dd>
                        </div>

                        <div>
                            <dt className="text-muted-foreground">Materia</dt>
                            <dd className="mt-0.5 font-medium text-foreground">
                                {material.materia ?? 'No disponible'}
                            </dd>
                        </div>

                        <div>
                            <dt className="text-muted-foreground">Tema</dt>
                            <dd className="mt-0.5 font-medium text-foreground">
                                {material.tema ?? 'Sin tema específico'}
                            </dd>
                        </div>

                        <div>
                            <dt className="text-muted-foreground">
                                Texto extraído
                            </dt>
                            <dd className="mt-0.5 font-medium text-foreground">
                                {caracteres.toLocaleString('es-EC')} caracteres
                            </dd>
                        </div>

                        <div>
                            <dt className="text-muted-foreground">
                                Identificador
                            </dt>
                            <dd className="mt-0.5 font-medium text-foreground">
                                #{material.material_id}
                            </dd>
                        </div>
                    </dl>

                    <p className="mt-4 rounded-lg bg-muted p-3 text-xs text-muted-foreground">
                        {explicacionExtraccion(estadoExtraccion)}
                    </p>
                </Card>

                <AutorizacionMaterial
                    material={material}
                    extraccion={extraccion}
                    cargando={cargandoAutorizacion}
                    error={
                        origenErrorAccion === 'autorizacion'
                            ? errorAccion
                            : null
                    }
                    onAutorizar={onAutorizar}
                    onRevocar={onRevocar}
                />

                <SugerenciaTemasMaterial material={material} />

                <Card className="min-w-0 border-red-200 dark:border-red-800 p-4 sm:p-5 @min-[850px]:col-span-3">
                    <CardHeader
                        titulo="Eliminar material"
                        descripcion="Solo puedes eliminar materiales que nunca se hayan usado para generar preguntas."
                    />

                    {origenErrorAccion === 'eliminacion' &&
                        errorAccion &&
                        (errorConflicto ? (
                            <div
                                role="alert"
                                className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-800 dark:text-amber-100"
                            >
                                <AlertTriangle
                                    className="mt-0.5 size-4 shrink-0"
                                    aria-hidden="true"
                                />
                                <div>
                                    <p className="font-medium">
                                        No se puede eliminar este material
                                    </p>
                                    <p className="mt-1">{errorAccion}</p>
                                    <p className="mt-1 text-xs">
                                        Si ya no deseas usarlo, revoca su
                                        autorización para IA. El material se
                                        conserva como parte del historial.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <p
                                role="alert"
                                className="mt-4 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300"
                            >
                                {errorAccion}
                            </p>
                        ))}

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                        <p className="max-w-xl text-xs text-muted-foreground">
                            Esta acción no se puede deshacer. Si el material ya
                            se usó en una generación de IA, el sistema impedirá
                            eliminarlo para no romper el historial.
                        </p>

                        <button
                            type="button"
                            onClick={onEliminar}
                            disabled={accion !== null}
                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-red-200 dark:border-red-800 bg-card px-4 text-sm font-medium text-red-700 dark:text-red-300 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {eliminando ? (
                                <>
                                    <Loader2
                                        className="size-4 motion-safe:animate-spin"
                                        aria-hidden="true"
                                    />
                                    Eliminando...
                                </>
                            ) : (
                                <>
                                    <Trash2
                                        className="size-4"
                                        aria-hidden="true"
                                    />
                                    Eliminar material
                                </>
                            )}
                        </button>
                    </div>
                </Card>
            </div>
        </div>
    );
}


