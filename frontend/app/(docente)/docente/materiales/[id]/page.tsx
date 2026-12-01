'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { RotateCw } from 'lucide-react';

import { ROUTES } from '@/constants/routes';
import RoleGuard from '@/features/auth/components/RoleGuard';
import DetalleMaterial from '@/features/materiales/components/DetalleMaterial';
import { useMaterialDetalle } from '@/features/materiales/hooks/useMaterialDetalle';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

const BOTON_SECUNDARIO =
    'inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export default function DetalleMaterialPage() {
    const params = useParams<{ id: string }>();
    const router = useRouter();

    const id = Number(params.id);
    const idValido = Number.isSafeInteger(id) && id > 0;

    const {
        material,
        extraccion,
        isLoading,
        error,
        accion,
        errorAccion,
        codigoErrorAccion,
        origenErrorAccion,
        mensaje,
        cargar,
        autorizar,
        revocar,
        eliminar,
        limpiarMensajes,
    } = useMaterialDetalle(idValido ? id : null);

    const [confirmacionPendiente, setConfirmacionPendiente] = useState<
        'revocar' | 'eliminar' | null
    >(null);

    async function confirmarAccionPendiente() {
        if (confirmacionPendiente === 'revocar') {
            await revocar();
            setConfirmacionPendiente(null);
            return;
        }

        if (confirmacionPendiente === 'eliminar') {
            const eliminado = await eliminar();
            setConfirmacionPendiente(null);

            if (eliminado) router.push(ROUTES.docente.materiales);
        }
    }

    return (
        <RoleGuard rolPermitido="docente">
            <main className="@container mx-auto w-full min-w-0 max-w-6xl space-y-5 p-3 sm:p-6">
                {!idValido ? (
                    <div
                        role="alert"
                        className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-5 text-sm text-red-700 dark:text-red-300"
                    >
                        <p>El identificador del material no es válido.</p>

                        <Link
                            href={ROUTES.docente.materiales}
                            className={`${BOTON_SECUNDARIO} mt-3`}
                        >
                            Volver a materiales
                        </Link>
                    </div>
                ) : isLoading && !material ? (
                    <div className="space-y-4" aria-busy="true">
                        <span className="sr-only">Cargando material...</span>

                        <div className="h-24 motion-safe:animate-pulse rounded-xl border border-border bg-card" />

                        <div className="grid gap-4 @min-[850px]:grid-cols-3">
                            <div className="h-80 motion-safe:animate-pulse rounded-xl border border-border bg-card @min-[850px]:col-span-2" />
                            <div className="h-80 motion-safe:animate-pulse rounded-xl border border-border bg-card" />
                        </div>
                    </div>
                ) : error ? (
                    <div
                        role="alert"
                        className="flex flex-col items-start gap-3 rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-5 text-sm text-red-700 dark:text-red-300"
                    >
                        <p>{error}</p>

                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => void cargar()}
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-800 bg-card px-3.5 font-medium text-red-700 dark:text-red-300 transition-colors hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
                            >
                                <RotateCw
                                    className="size-4"
                                    aria-hidden="true"
                                />
                                Reintentar
                            </button>

                            <Link
                                href={ROUTES.docente.materiales}
                                className={BOTON_SECUNDARIO}
                            >
                                Volver a materiales
                            </Link>
                        </div>
                    </div>
                ) : !material ? (
                    <div className="rounded-xl border border-dashed border-input bg-card p-8 text-center">
                        <p className="font-medium text-foreground">
                            No encontramos este material.
                        </p>

                        <p className="mt-1 text-sm text-muted-foreground">
                            Puede que se haya eliminado o que no pertenezca a tu
                            cuenta.
                        </p>

                        <Link
                            href={ROUTES.docente.materiales}
                            className={`${BOTON_SECUNDARIO} mt-4`}
                        >
                            Volver a materiales
                        </Link>
                    </div>
                ) : (
                    <DetalleMaterial
                        material={material}
                        extraccion={extraccion}
                        accion={accion}
                        errorAccion={errorAccion}
                        codigoErrorAccion={codigoErrorAccion}
                        origenErrorAccion={origenErrorAccion}
                        mensaje={mensaje}
                        onLimpiarMensajes={limpiarMensajes}
                        onAutorizar={autorizar}
                        onRevocar={() => setConfirmacionPendiente('revocar')}
                        onEliminar={() => setConfirmacionPendiente('eliminar')}
                    />
                )}
                <ConfirmDialog
                    abierto={confirmacionPendiente !== null}
                    titulo={
                        confirmacionPendiente === 'revocar'
                            ? '¿Revocar autorización para IA?'
                            : '¿Eliminar material?'
                    }
                    textoConfirmar={
                        confirmacionPendiente === 'revocar'
                            ? 'Revocar autorización'
                            : 'Eliminar material'
                    }
                    varianteConfirmar="destructiva"
                    onConfirmar={() => void confirmarAccionPendiente()}
                    onCancelar={() => setConfirmacionPendiente(null)}
                    procesando={accion !== null}
                >
                    {confirmacionPendiente === 'revocar' ? (
                        <>
                            <p>
                                ¿Revocar la autorización de &quot;{material?.titulo}&quot; para IA?
                            </p>
                            <p>
                                Dejará de usarse en nuevas generaciones de preguntas.
                            </p>
                        </>
                    ) : (
                        <>
                            <p>
                                ¿Eliminar el material &quot;{material?.titulo}&quot;?
                            </p>
                            <p>Esta acción no se puede deshacer.</p>
                        </>
                    )}
                </ConfirmDialog>
            </main>
        </RoleGuard>
    );
}


