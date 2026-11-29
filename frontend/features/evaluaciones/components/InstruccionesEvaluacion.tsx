'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    ArrowLeft,
    BookOpenText,
    CalendarClock,
    ClipboardList,
    Clock3,
    RefreshCw,
} from 'lucide-react';

import { Badge } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants/routes';
import { useInstruccionesEvaluacion } from '../hooks/useInstruccionesEvaluacion';
import { useIniciarRendicion } from '../hooks/useIniciarRendicion';
import type {
    InstruccionesEvaluacionEstudiante,
    RendicionEstudiante,
} from '../types';

const FORMATO_FECHA_HORA = new Intl.DateTimeFormat('es-BO', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/La_Paz',
});

// Solo la hora (HH:mm) en la zona horaria de Bolivia.
const HORA_CORTA = new Intl.DateTimeFormat('es-BO', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/La_Paz',
});

function fechaVisible(fecha: string | null): string {
    if (!fecha) return 'No disponible';

    const fechaParseada = new Date(fecha);
    if (Number.isNaN(fechaParseada.getTime())) return 'No disponible';

    return FORMATO_FECHA_HORA.format(fechaParseada);
}

function PanelCarga() {
    return (
        <main
            aria-busy="true"
            aria-label="Cargando instrucciones"
            className="@container mx-auto w-full min-w-0 max-w-5xl space-y-4 p-3 sm:p-6"
        >
            <p role="status" className="text-sm text-muted-foreground">
                Cargando las instrucciones de la evaluación...
            </p>
            <div className="h-48 motion-safe:animate-pulse rounded-xl border border-border bg-card" />
            <div className="h-40 motion-safe:animate-pulse rounded-xl border border-border bg-card" />
        </main>
    );
}

function PanelError({
    error,
    noDisponible,
    recargar,
}: {
    error: string;
    noDisponible: boolean;
    recargar: () => Promise<void>;
}) {
    return (
        <main className="@container mx-auto w-full min-w-0 max-w-5xl space-y-4 p-3 sm:p-6">
            <section
                role="alert"
                className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-5"
            >
                <h1 className="text-base font-semibold text-amber-950 dark:text-amber-100">
                    {noDisponible
                        ? 'Instrucciones no disponibles'
                        : 'No se pudieron cargar las instrucciones'}
                </h1>
                <p className="mt-2 text-sm text-amber-900 dark:text-amber-100">
                    {noDisponible
                        ? 'No es posible acceder a estas instrucciones. La evaluación podría no estar asignada a tu cuenta o estar fuera de su periodo de disponibilidad.'
                        : error}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => void recargar()}
                    >
                        <RefreshCw aria-hidden="true" />
                        Reintentar
                    </Button>
                    <Link
                        href={ROUTES.estudiante.evaluaciones}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                        <ArrowLeft className="size-4" aria-hidden="true" />
                        Volver a mis evaluaciones
                    </Link>
                </div>
            </section>
        </main>
    );
}

function ResumenEvaluacion({
    instrucciones,
}: {
    instrucciones: InstruccionesEvaluacionEstudiante;
}) {
    return (
        <>
            <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <div className="flex items-start gap-3">
                    <span
                        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
                        aria-hidden="true"
                    >
                        <BookOpenText className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-lg font-semibold text-foreground">
                                {instrucciones.titulo ?? 'Evaluación'}
                            </h1>
                            <Badge tono="emerald">
                                <span
                                    aria-hidden="true"
                                    className="mr-1.5 size-1.5 rounded-full bg-current"
                                />
                                Disponible
                            </Badge>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {instrucciones.docente ?? 'Docente no disponible'}
                            <span aria-hidden="true"> · </span>
                            {instrucciones.materia ?? 'Materia no disponible'}
                        </p>
                    </div>
                </div>

                <dl className="mt-5 grid grid-cols-2 overflow-hidden rounded-lg border border-border @min-[600px]:grid-cols-4">
                    <div className="border-b border-r border-border p-3 @min-[600px]:border-b-0">
                        <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                            Duración
                        </dt>
                        <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                            <Clock3
                                className="size-3.5 text-muted-foreground sm:hidden"
                                aria-hidden="true"
                            />
                            {instrucciones.duracion_min === null
                                ? 'No indicada'
                                : `${instrucciones.duracion_min} minutos`}
                        </dd>
                    </div>
                    <div className="border-b border-border p-3 @min-[600px]:border-r">
                        <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                            Hora de inicio
                        </dt>
                        <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                            <CalendarClock
                                className="size-3.5 text-muted-foreground sm:hidden"
                                aria-hidden="true"
                            />
                            {fechaVisible(instrucciones.disponible_desde)}
                        </dd>
                    </div>
                    <div className="border-r border-border p-3">
                        <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                            Hora límite
                        </dt>
                        <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                            <CalendarClock
                                className="size-3.5 text-muted-foreground sm:hidden"
                                aria-hidden="true"
                            />
                            {fechaVisible(instrucciones.disponible_hasta)}
                        </dd>
                    </div>
                    <div className="p-3">
                        <dt className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">
                            Cantidad de preguntas
                        </dt>
                        <dd className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-foreground">
                            <ClipboardList
                                className="size-3.5 text-muted-foreground sm:hidden"
                                aria-hidden="true"
                            />
                            {instrucciones.total_preguntas}
                        </dd>
                    </div>
                </dl>
            </section>

            <section className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6">
                <h2 className="text-sm font-semibold text-foreground">
                    Instrucciones generales
                </h2>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                    {instrucciones.instrucciones?.trim() ||
                        'El docente no agregó instrucciones para esta evaluación.'}
                </p>
            </section>
        </>
    );
}

export default function InstruccionesEvaluacion({
    examenId,
}: {
    examenId: number;
}) {
    const router = useRouter();
    const { instrucciones, cargando, error, noDisponible, recargar } =
        useInstruccionesEvaluacion(examenId);
    const {
        rendicion,
        iniciando,
        error: errorInicio,
        iniciarORecuperar,
    } = useIniciarRendicion();
    const [paraleloId, setParaleloId] = useState<number | null>(null);
    const [errorNavegacion, setErrorNavegacion] = useState('');
     const [comprendeRestricciones, setComprendeRestricciones] = useState(false);
    // Modal que avisa que al iniciar empieza la cuenta regresiva.
    const [confirmandoInicio, setConfirmandoInicio] = useState(false);

    if (cargando) return <PanelCarga />;

    if (error || !instrucciones) {
        return (
            <PanelError
                error={error}
                noDisponible={noDisponible}
                recargar={recargar}
            />
        );
    }

    const paraleloSeleccionado = instrucciones.paralelos_rendicion.some(
        (paralelo) => paralelo.paralelo_id === paraleloId,
    )
        ? paraleloId
        : instrucciones.paralelos_rendicion.length === 1
          ? instrucciones.paralelos_rendicion[0].paralelo_id
          : null;

    const continuarEvaluacion = async () => {
        // Se cierra el modal antes de iniciar (el botón queda en «Iniciando...»).
        setConfirmandoInicio(false);
        if (paraleloSeleccionado === null || iniciando ||
             (instrucciones.bloquear_primer_cambio_pestana && !comprendeRestricciones)) return;

        setErrorNavegacion('');
        const resultado = await iniciarORecuperar(
            examenId,
            paraleloSeleccionado,
        );
        if (!resultado) return;

        if (!esRendicionValida(resultado, examenId)) {
            setErrorNavegacion(
                'El servidor no confirmó una rendición activa válida. Inténtalo nuevamente.',
            );
            return;
        }

        router.push(ROUTES.estudiante.rendicionEvaluacion(examenId));
    };

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-5xl space-y-4 p-3 sm:p-6">
            <ResumenEvaluacion instrucciones={instrucciones} />

             <section className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-5" aria-label="Condiciones de seguridad">
                 <h2 className="text-sm font-semibold text-amber-950 dark:text-amber-100">Condiciones de seguridad</h2>
                 <p className="mt-2 text-sm leading-6 text-amber-900 dark:text-amber-100">
                     SafeTest puede detectar y registrar cambios de visibilidad de la pestaña
                     durante la rendición. No controla otras aplicaciones ni puede garantizar
                     que se detecten todos los cambios. Un evento puede ser accidental.
                 </p>
                 {instrucciones.bloquear_primer_cambio_pestana ? (
                     <label className="mt-3 flex items-start gap-2 text-sm text-amber-950 dark:text-amber-100">
                         <input type="checkbox" checked={comprendeRestricciones}
                             onChange={(e) => setComprendeRestricciones(e.target.checked)}
                             className="mt-1 size-4 shrink-0 accent-amber-800" />
                         <span>Entiendo que un solo cambio de pestaña detectado bloqueará mi
                             rendición hasta que el docente la revise y desbloquee.</span>
                     </label>
                 ) : (
                     <p className="mt-2 text-xs text-amber-900 dark:text-amber-100">No hay bloqueo automático configurado para esta evaluación.</p>
                 )}
             </section>

            <section className="flex flex-col gap-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 p-4 @min-[650px]:flex-row @min-[650px]:items-center @min-[650px]:justify-between sm:p-5">
                <div>
                    <h2 className="text-sm font-semibold text-blue-950 dark:text-blue-100">
                        {rendicion
                            ? 'Tu intento está activo'
                            : '¿Listo para comenzar?'}
                    </h2>
                    <p className="mt-1 text-sm text-blue-800 dark:text-blue-100">
                        {rendicion
                            ? `Se fijaron ${rendicion.preguntas.length} preguntas para este intento.`
                            : 'Al iniciar, se guardará tu intento y se mantendrán las preguntas asignadas.'}
                    </p>
                </div>
                {instrucciones.paralelos_rendicion.length > 0 && (
                    <label className="text-sm text-blue-950 dark:text-blue-100">
                        Paralelo de la rendición
                        <select
                            value={paraleloSeleccionado ?? ''}
                            onChange={(evento) =>
                                setParaleloId(
                                    evento.target.value
                                        ? Number(evento.target.value)
                                        : null,
                                )
                            }
                            disabled={iniciando || Boolean(rendicion)}
                            className="mt-1 block min-h-11 w-full rounded-md border border-blue-300 dark:border-blue-800 bg-card px-2 text-sm"
                        >
                            <option value="" disabled>
                                Selecciona un paralelo
                            </option>
                            {instrucciones.paralelos_rendicion.map(
                                (paralelo) => (
                                    <option
                                        key={paralelo.paralelo_id}
                                        value={paralelo.paralelo_id}
                                    >
                                        {paralelo.nombre_paralelo}
                                    </option>
                                ),
                            )}
                        </select>
                    </label>
                )}
                <Button
                    type="button"
                    disabled={
                        iniciando ||
                        paraleloSeleccionado === null ||
                        instrucciones.paralelos_rendicion.length === 0 ||
                         (instrucciones.bloquear_primer_cambio_pestana && !comprendeRestricciones)
                    }
                    onClick={() =>
                        // Un intento ya iniciado se retoma sin modal.
                        rendicion
                            ? void continuarEvaluacion()
                            : setConfirmandoInicio(true)
                    }
                    className="min-h-11 shrink-0 bg-primary text-primary-foreground hover:bg-primary/90"
                >
                    {iniciando
                        ? 'Iniciando...'
                        : rendicion
                          ? 'Continuar evaluación'
                          : 'Iniciar evaluación'}
                </Button>
            </section>
            {instrucciones.paralelos_rendicion.length === 0 && (
                <p role="alert" className="text-sm text-amber-800 dark:text-amber-100">
                    No hay un paralelo asociado disponible para registrar el
                    intento.
                </p>
            )}
            {errorInicio && (
                <p role="alert" className="text-sm text-amber-800 dark:text-amber-100">
                    {errorInicio}
                </p>
            )}
            {errorNavegacion && (
                <p role="alert" className="text-sm text-amber-800 dark:text-amber-100">
                    {errorNavegacion}
                </p>
            )}
            {iniciando && (
                <p
                    role="status"
                    aria-live="polite"
                    className="text-sm text-blue-800 dark:text-blue-100"
                >
                    Iniciando o recuperando tu evaluación...
                </p>
            )}
            {rendicion && (
                <p role="status" className="text-sm text-emerald-800 dark:text-emerald-100">
                    {rendicion.recuperada
                        ? 'Se recuperó tu intento activo.'
                        : 'La evaluación se inició correctamente.'}
                </p>
            )}

            <Link
                href={ROUTES.estudiante.evaluaciones}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Volver a mis evaluaciones
            </Link>

            <ConfirmDialog
                abierto={confirmandoInicio}
                titulo="¿Iniciar la evaluación ahora?"
                textoConfirmar="Sí, iniciar"
                textoCancelar="Todavía no"
                procesando={iniciando}
                onCancelar={() => setConfirmandoInicio(false)}
                onConfirmar={() => void continuarEvaluacion()}
            >
                <p>
                    Al iniciar comenzará la{' '}
                    <strong className="text-foreground">
                        cuenta regresiva de tu tiempo
                    </strong>{' '}
                    y no se detiene aunque salgas de la página.
                </p>
                <p>
                    {instrucciones.duracion_min === null
                        ? 'Tendrás el tiempo que indique el docente.'
                        : `Tendrás ${instrucciones.duracion_min} minutos desde que inicies`}
                    {instrucciones.disponible_hasta
                        ? `, o hasta las ${HORA_CORTA.format(new Date(instrucciones.disponible_hasta))} si la ventana de la evaluación cierra antes.`
                        : '.'}
                </p>
            </ConfirmDialog>
        </main>
    );
}

function esRendicionValida(
    rendicion: RendicionEstudiante,
    examenId: number,
): boolean {
    return (
        rendicion.examen_id === examenId &&
        rendicion.estado === 'en_curso' &&
        Array.isArray(rendicion.preguntas) &&
        rendicion.preguntas.length > 0
    );
}


