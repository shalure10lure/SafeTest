'use client';

import Link from 'next/link';
import { BookOpen, RefreshCw } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import { estudiantePanelService } from '@/features/estudiante-panel/estudiante-panel.service';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

/** Lista de paralelos en los que está inscrito el estudiante. */
export default function MisParalelosPage() {
    const { datos, cargando, error, recargar } = useCargaPanel(
        () => estudiantePanelService.listarParalelos(),
        'No se pudieron cargar tus paralelos',
    );
    const paralelos = datos ?? [];

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1600px] min-h-full space-y-5 p-3 sm:p-6">
            {cargando ? (
                <p role="status" className="text-sm text-muted-foreground">
                    Cargando tus paralelos...
                </p>
            ) : error ? (
                <Alerta
                    tono="error"
                    titulo="No se pudieron cargar tus paralelos"
                    accion={
                        <button
                            type="button"
                            onClick={() => void recargar()}
                            className="inline-flex items-center gap-2 text-sm font-semibold text-red-900 dark:text-red-100 underline underline-offset-2"
                        >
                            <RefreshCw className="size-4" aria-hidden="true" />
                            Intentar de nuevo
                        </button>
                    }
                >
                    {error}
                </Alerta>
            ) : paralelos.length === 0 ? (
                <section className="rounded-xl border border-dashed border-input bg-card px-6 py-12 text-center">
                    <BookOpen
                        className="mx-auto size-9 text-muted-foreground"
                        aria-hidden="true"
                    />
                    <h2 className="mt-3 text-sm font-semibold text-foreground">
                        Todavía no estás inscrito en ningún paralelo
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Acepta la invitación de tu docente para ver tus paralelos aquí.
                    </p>
                    <Link
                        href={ROUTES.estudiante.invitaciones}
                        className="mt-3 inline-flex text-sm font-medium text-primary hover:underline"
                    >
                        Ir a mis invitaciones
                    </Link>
                </section>
            ) : (
                <section
                    aria-label="Paralelos inscritos"
                    className="grid gap-4 @min-[560px]:grid-cols-2 @min-[900px]:grid-cols-3"
                >
                    {paralelos.map((paralelo) => (
                        <Card key={paralelo.paralelo_id} className="p-5">
                            <div className="flex items-start justify-between gap-3">
                                <h2 className="min-w-0 break-words text-base font-semibold text-foreground">
                                    {paralelo.materia ?? 'Materia no disponible'}
                                </h2>
                                {paralelo.periodo && (
                                    <span className="shrink-0 rounded-full bg-emerald-100 dark:bg-emerald-900/50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                                        {paralelo.periodo}
                                    </span>
                                )}
                            </div>
                            <p className="mt-1 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                                {paralelo.nombre_paralelo}
                            </p>
                            <p className="mt-3 border-t border-border pt-3 text-sm text-muted-foreground">
                                Docente: {paralelo.docente ?? 'No disponible'}
                            </p>
                            <Link
                                href={ROUTES.estudiante.paraleloDetalle(
                                    paralelo.paralelo_id,
                                )}
                                className="mt-4 inline-flex min-h-10 w-full items-center justify-center rounded-lg border border-border text-sm font-medium text-foreground hover:bg-muted"
                            >
                                Ver paralelo
                            </Link>
                        </Card>
                    ))}
                </section>
            )}
        </main>
    );
}
