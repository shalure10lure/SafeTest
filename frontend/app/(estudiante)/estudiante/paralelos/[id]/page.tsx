'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { ArrowLeft, Lock, RefreshCw } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import { calcularEstado } from '@/features/evaluaciones/estado-evaluacion-estudiante';
import { useEvaluacionesAsignadas } from '@/features/evaluaciones/hooks/useEvaluacionesAsignadas';
import { estudiantePanelService } from '@/features/estudiante-panel/estudiante-panel.service';
import type { EvaluacionParalelo } from '@/features/estudiante-panel/types';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

// Fecha corta con hora en la zona horaria de Bolivia.
const FORMATO_FECHA = new Intl.DateTimeFormat('es-BO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/La_Paz',
});

// Clases de los botones de la fila.
const BOTON_VERDE =
    'inline-flex min-h-9 items-center rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800';
const BOTON_BORDE =
    'inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-muted';

/** Detalle de un paralelo: datos generales y sus evaluaciones. */
export default function DetalleParaleloPage() {
    const { id } = useParams<{ id: string }>();
    const paraleloId = Number(id);
    const idValido = Number.isSafeInteger(paraleloId) && paraleloId > 0;

    const { datos, cargando, error, estado, recargar } = useCargaPanel(
        () => estudiantePanelService.detalleParalelo(paraleloId),
        'No se pudo cargar el paralelo',
        paraleloId,
    );

    // Estados de las evaluaciones (disponible, entregada, etc.).
    const {
        evaluaciones: asignadas,
        rendiciones = {},
        resultados = {},
        cargandoEstados = false,
    } = useEvaluacionesAsignadas();

    // Fila de una evaluación: estado + acción disponible.
    function FilaEvaluacion({ evaluacion }: { evaluacion: EvaluacionParalelo }) {
        const asignada = asignadas.find((a) => a.examen_id === evaluacion.examen_id);
        const calculado = asignada
            ? calcularEstado(asignada, rendiciones[evaluacion.examen_id], resultados[evaluacion.examen_id])
            : null;

        let insignia = null as ReactNode;
        let accion = null as ReactNode;

        if (cargandoEstados || !calculado) {
            accion = <span className="text-xs text-muted-foreground">Verificando…</span>;
        } else if (calculado.estado === 'entregada') {
            insignia = <span className="rounded-full border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">Completada</span>;
            accion = calculado.resultadoPublicado ? (
                <Link href={ROUTES.estudiante.resultadoDetalle(evaluacion.examen_id)} className={BOTON_BORDE}>Ver resultado</Link>
            ) : (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground"><Lock className="size-3.5" aria-hidden="true" />Resultado no publicado</span>
            );
        } else if (calculado.estado === 'disponible' || calculado.estado === 'en_curso') {
            insignia = <span className="rounded-full border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-2.5 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300">{calculado.estado === 'en_curso' ? 'En curso' : 'Disponible'}</span>;
            accion = (
                <Link href={ROUTES.estudiante.instruccionesEvaluacion(evaluacion.examen_id)} className={BOTON_VERDE}>
                    {calculado.estado === 'en_curso' ? 'Continuar' : 'Rendir'}
                </Link>
            );
        } else if (calculado.estado === 'proxima') {
            insignia = <span className="rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 px-2.5 py-0.5 text-xs font-medium text-slate-600 dark:text-slate-400">Próxima</span>;
            accion = <span className="text-xs text-muted-foreground">Aún no disponible</span>;
        } else {
            insignia = <span className="rounded-full border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-300">Bloqueada</span>;
            accion = <span className="text-xs text-muted-foreground">{calculado.motivoBloqueo === 'seguridad' ? 'Pide al docente que la desbloquee' : 'La ventana de acceso cerró'}</span>;
        }

        return (
            <li className="flex flex-col gap-2 border-t border-border py-3 first:border-t-0 @min-[560px]:flex-row @min-[560px]:items-center @min-[560px]:justify-between">
                <div className="min-w-0">
                    <p className="break-words text-sm font-medium text-foreground">{evaluacion.titulo ?? 'Evaluación sin título'}</p>
                    <p className="text-xs text-muted-foreground">
                        {evaluacion.disponible_desde ? FORMATO_FECHA.format(new Date(evaluacion.disponible_desde)) : 'Fecha por confirmar'}
                    </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">{insignia}{accion}</div>
            </li>
        );
    }

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1600px] space-y-5 p-3 sm:p-6">
            <Link
                href={ROUTES.estudiante.paralelos}
                className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Volver a mis paralelos
            </Link>

            {!idValido ? (
                <Alerta tono="error" titulo="Paralelo no válido">El enlace no corresponde a un paralelo.</Alerta>
            ) : cargando ? (
                <p role="status" className="text-sm text-muted-foreground">Cargando el paralelo...</p>
            ) : error || !datos ? (
                <Alerta
                    tono={estado === 404 ? 'aviso' : 'error'}
                    titulo={estado === 404 ? 'No encontramos este paralelo' : 'No se pudo cargar el paralelo'}
                    accion={estado === 404 ? undefined : (
                        <button type="button" onClick={() => void recargar()} className="inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-2">
                            <RefreshCw className="size-4" aria-hidden="true" />Intentar de nuevo
                        </button>
                    )}
                >
                    {estado === 404 ? 'No estás inscrito en este paralelo o ya no existe.' : error}
                </Alerta>
            ) : (
                <>
                    <Card className="p-5">
                        <dl className="grid gap-4 @min-[640px]:grid-cols-3">
                            <div className="min-w-0 border-l-2 border-emerald-200 dark:border-emerald-800 pl-3">
                                <dt className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">Materia</dt>
                                <dd className="mt-1 break-words text-sm font-semibold text-foreground">{datos.materia ?? '—'}</dd>
                            </div>
                            <div className="min-w-0 border-l-2 border-emerald-200 dark:border-emerald-800 pl-3">
                                <dt className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">Docente</dt>
                                <dd className="mt-1 break-words text-sm font-semibold text-foreground">{datos.docente ?? '—'}</dd>
                                {datos.docente_correo && <dd className="break-all text-xs text-muted-foreground">{datos.docente_correo}</dd>}
                            </div>
                            <div className="min-w-0 border-l-2 border-emerald-200 dark:border-emerald-800 pl-3">
                                <dt className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">Periodo · Paralelo</dt>
                                <dd className="mt-1 text-sm font-semibold text-foreground">{datos.periodo ?? '—'} · {datos.nombre_paralelo}</dd>
                            </div>
                        </dl>
                    </Card>

                    <Card className="p-5">
                        <div className="flex items-center justify-between gap-3">
                            <h2 className="text-sm font-semibold text-foreground">Evaluaciones asignadas</h2>
                            <span className="text-xs text-muted-foreground">{datos.evaluaciones.length} en total</span>
                        </div>
                        {datos.evaluaciones.length === 0 ? (
                            <p className="mt-3 rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">Tu docente todavía no asignó evaluaciones a este paralelo.</p>
                        ) : (
                            <ul className="mt-2">
                                {datos.evaluaciones.map((evaluacion) => (
                                    <FilaEvaluacion key={evaluacion.examen_id} evaluacion={evaluacion} />
                                ))}
                            </ul>
                        )}
                    </Card>
                </>
            )}
        </main>
    );
}
