'use client';

import { ShieldCheck, ShieldOff, Sparkles } from 'lucide-react';

import { Card, CardHeader } from '@/components/ui/Card';

import { formatearFecha } from '../formato';
import { puedeAutorizarParaIa } from '../elegibilidad';
import type {
    EstadoExtraccionDetalle,
    Material,
} from '../types';
import { BadgeAutorizacion } from './EstadoMaterial';

interface AutorizacionMaterialProps {
    material: Material;
    extraccion: EstadoExtraccionDetalle | null;
    cargando: boolean;
    error: string | null;
    onAutorizar: () => void;
    onRevocar: () => void;
}

export default function AutorizacionMaterial({
    material,
    extraccion,
    cargando,
    error,
    onAutorizar,
    onRevocar,
}: AutorizacionMaterialProps) {
    // `disponible_para_ia` exige que el material ya esté autorizado, así que
    // no sirve para decidir si se puede autorizar.
    const puedeAutorizar = puedeAutorizarParaIa(material, extraccion);

    return (
        <Card className="min-w-0 p-4 sm:p-5" aria-labelledby="autorizacion-ia">
            <CardHeader
                titulo="Uso del material en IA"
                descripcion="Controla si este documento puede usarse para generar preguntas."
            />

            <dl className="mt-4 space-y-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Estado actual</dt>
                    <dd>
                        <BadgeAutorizacion
                            autorizado={material.autorizado_ia}
                        />
                    </dd>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                    <dt className="text-muted-foreground">Autorizado desde</dt>
                    <dd className="font-medium text-foreground">
                        {material.autorizado_ia
                            ? formatearFecha(material.autorizado_en)
                            : '—'}
                    </dd>
                </div>
            </dl>

            {material.activo && !material.autorizado_ia && (
                <p className="mt-4 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-100">
                    El material está activo, pero eso no significa que esté
                    autorizado para IA. La autorización es una acción aparte que
                    solo tú puedes realizar.
                </p>
            )}

            {material.autorizado_ia ? (
                <button
                    type="button"
                    onClick={onRevocar}
                    disabled={cargando}
                    className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-red-200 dark:border-red-800 bg-card px-4 text-sm font-medium text-red-700 dark:text-red-300 transition-colors hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    <ShieldOff className="size-4" aria-hidden="true" />
                    {cargando
                        ? 'Revocando autorización...'
                        : 'Revocar autorización para IA'}
                </button>
            ) : (
                <>
                    <button
                        type="button"
                        onClick={onAutorizar}
                        disabled={cargando || !puedeAutorizar}
                        className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <ShieldCheck className="size-4" aria-hidden="true" />
                        {cargando
                            ? 'Autorizando...'
                            : 'Autorizar para IA'}
                    </button>

                    {!puedeAutorizar && (
                        <p className="mt-2 text-xs text-muted-foreground">
                            {!material.activo
                                ? 'El material está inactivo, por lo que no puede autorizarse.'
                                : 'Este material no tiene texto extraído, así que no puede usarse en IA.'}
                        </p>
                    )}
                </>
            )}

            {error && (
                <p
                    role="alert"
                    className="mt-3 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300"
                >
                    {error}
                </p>
            )}

            <p className="mt-4 flex items-start gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
                <Sparkles
                    className="mt-0.5 size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                />
                Solo los materiales autorizados y con texto extraído se incluyen
                al generar preguntas con IA.
            </p>
        </Card>
    );
}


