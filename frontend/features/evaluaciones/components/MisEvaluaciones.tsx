'use client';

import { useState } from 'react';
import {
    CalendarClock,
    CheckCircle2,
    ClipboardList,
    Clock3,
    Lock,
    RefreshCw,
    Search,
    X,
} from 'lucide-react';
import Link from 'next/link';

import Alerta from '@/components/ui/Alerta';
import { Badge } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import { useEvaluacionesAsignadas } from '../hooks/useEvaluacionesAsignadas';
import {
    ETIQUETAS_ESTADO,
    FILTROS,
    calcularEstado,
    coincideConFiltro,
    type EstadoCalculado,
    type FiltroEvaluaciones,
} from '../estado-evaluacion-estudiante';
import type { EvaluacionAsignada } from '../types';

// Formato de fecha y hora en la zona horaria de Bolivia.
const FORMATO_FECHA = new Intl.DateTimeFormat('es-BO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/La_Paz',
});

// Solo el día (para saber si inicio y fin son el mismo día).
const FORMATO_DIA = new Intl.DateTimeFormat('es-BO', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/La_Paz',
});

// Solo la hora.
const FORMATO_HORA = new Intl.DateTimeFormat('es-BO', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/La_Paz',
});

// Texto de la ventana de disponibilidad de una evaluación.
function mostrarVentana(evaluacion: EvaluacionAsignada): string {
    const { disponible_desde: inicio, disponible_hasta: fin } = evaluacion;

    if (!inicio) {
        return fin
            ? `Hasta ${FORMATO_FECHA.format(new Date(fin))}`
            : 'Fechas por confirmar';
    }
    if (!fin) return `Desde ${FORMATO_FECHA.format(new Date(inicio))}`;

    const fechaInicio = new Date(inicio);
    const fechaFin = new Date(fin);
    const mismoDia =
        FORMATO_DIA.format(fechaInicio) === FORMATO_DIA.format(fechaFin);

    return mismoDia
        ? `${FORMATO_FECHA.format(fechaInicio)} – ${FORMATO_HORA.format(fechaFin)}`
        : `${FORMATO_FECHA.format(fechaInicio)} – ${FORMATO_FECHA.format(fechaFin)}`;
}

// Clases compartidas por los botones verdes de acción.
const CLASE_BOTON_PRIMARIO =
    'inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @min-[640px]:w-auto';

// Clases del botón secundario (borde).
const CLASE_BOTON_SECUNDARIO =
    'inline-flex min-h-11 w-full shrink-0 items-center justify-center rounded-lg border border-border px-4 text-xs font-semibold text-primary transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring @min-[640px]:w-auto';

// Quita tildes y mayúsculas para comparar textos al buscar.
function normalizarBusqueda(texto: string): string {
    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

// Zona derecha de la tarjeta: cambia según el estado de la evaluación.
function AccionEvaluacion({
    evaluacion,
    calculado,
    cargandoEstados,
}: {
    evaluacion: EvaluacionAsignada;
    calculado: EstadoCalculado;
    cargandoEstados: boolean;
}) {
    // Mientras no se conoce si ya la entregó, no se ofrece ninguna acción.
    if (cargandoEstados) {
        return (
            <p
                role="status"
                className="text-xs text-muted-foreground @min-[640px]:text-right"
            >
                Verificando estado…
            </p>
        );
    }

    switch (calculado.estado) {
        case 'disponible':
        case 'en_curso':
            return (
                <Link
                    href={ROUTES.estudiante.instruccionesEvaluacion(
                        evaluacion.examen_id,
                    )}
                    className={CLASE_BOTON_PRIMARIO}
                >
                    {calculado.estado === 'en_curso'
                        ? 'Continuar evaluación'
                        : 'Iniciar evaluación'}
                </Link>
            );

        case 'proxima':
            return (
                <p className="text-xs text-muted-foreground @min-[640px]:text-right">
                    Disponible desde:
                    <br />
                    <span className="font-semibold text-foreground">
                        {evaluacion.disponible_desde
                            ? FORMATO_FECHA.format(
                                  new Date(evaluacion.disponible_desde),
                              )
                            : 'Por confirmar'}
                    </span>
                </p>
            );

        case 'bloqueada':
            return (
                <div className="max-w-xs text-xs text-amber-800 dark:text-amber-100 @min-[640px]:text-right">
                    <p className="inline-flex items-center gap-1.5 font-semibold">
                        <Lock className="size-3.5" aria-hidden="true" />
                        {calculado.motivoBloqueo === 'seguridad'
                            ? 'Rendición bloqueada por seguridad'
                            : 'Evaluación bloqueada por disponibilidad'}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                        {calculado.motivoBloqueo === 'seguridad'
                            ? 'Se detectó un cambio de pestaña. Pide a tu docente que la desbloquee para continuar.'
                            : 'La ventana de acceso cerró y no registraste entrega.'}
                    </p>
                </div>
            );

        case 'entregada':
            return (
                <div className="text-xs text-muted-foreground @min-[640px]:text-right">
                    {calculado.resultadoPublicado ? (
                        <Link
                            href={ROUTES.estudiante.resultadoDetalle(
                                evaluacion.examen_id,
                            )}
                            className={CLASE_BOTON_SECUNDARIO}
                        >
                            Ver resultado
                        </Link>
                    ) : (
                        <p className="inline-flex items-center gap-1.5">
                            <Lock className="size-3.5" aria-hidden="true" />
                            Resultado no publicado
                        </p>
                    )}
                </div>
            );

        default:
            return (
                <p className="text-xs text-muted-foreground @min-[640px]:text-right">
                    El docente aún no definió las fechas.
                </p>
            );
    }
}

// Tarjeta de una evaluación (misma estructura visual de siempre).
function TarjetaEvaluacion({
    evaluacion,
    calculado,
    cargandoEstados,
}: {
    evaluacion: EvaluacionAsignada;
    calculado: EstadoCalculado;
    cargandoEstados: boolean;
}) {
    // Insignia según el estado calculado.
    const estado = ETIQUETAS_ESTADO[calculado.estado];

    return (
        <article className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-4 @min-[640px]:flex-row @min-[640px]:items-start @min-[640px]:justify-between">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="break-words text-sm font-semibold text-foreground">
                            {evaluacion.titulo ?? 'Evaluación sin título'}
                        </h2>
                        <Badge tono={estado.tono}>
                            <span
                                aria-hidden="true"
                                className="mr-1.5 size-1.5 rounded-full bg-current"
                            />
                            {estado.etiqueta}
                        </Badge>
                    </div>

                    <p className="mt-1 text-xs text-muted-foreground">
                        {evaluacion.materia ?? 'Materia no disponible'}
                        <span aria-hidden="true"> · </span>
                        Docente: {evaluacion.docente ?? 'No disponible'}
                    </p>

                    <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                        <div className="inline-flex items-center gap-1.5">
                            <CalendarClock
                                className="size-3.5"
                                aria-hidden="true"
                            />
                            <dt className="sr-only">Disponibilidad</dt>
                            <dd>{mostrarVentana(evaluacion)}</dd>
                        </div>
                        <div className="inline-flex items-center gap-1.5">
                            <Clock3 className="size-3.5" aria-hidden="true" />
                            <dt className="sr-only">Duración</dt>
                            <dd>
                                {evaluacion.duracion_min === null
                                    ? 'Duración no indicada'
                                    : `${evaluacion.duracion_min} min`}
                            </dd>
                        </div>
                        <div className="inline-flex items-center gap-1.5">
                            <ClipboardList
                                className="size-3.5"
                                aria-hidden="true"
                            />
                            <dt className="sr-only">Preguntas</dt>
                            <dd>
                                {evaluacion.total_preguntas}{' '}
                                {evaluacion.total_preguntas === 1
                                    ? 'pregunta'
                                    : 'preguntas'}
                            </dd>
                        </div>
                    </dl>
                </div>

                <AccionEvaluacion
                    evaluacion={evaluacion}
                    calculado={calculado}
                    cargandoEstados={cargandoEstados}
                />
            </div>
        </article>
    );
}

// Esqueleto mientras carga la lista.
function CargandoEvaluaciones() {
    return (
        <section
            aria-label="Cargando evaluaciones"
            aria-busy="true"
            className="space-y-3"
        >
            <p role="status" className="text-sm text-muted-foreground">
                Cargando tus evaluaciones...
            </p>
            {[0, 1, 2].map((item) => (
                <div
                    key={item}
                    aria-hidden="true"
                    className="h-24 motion-safe:animate-pulse rounded-xl border border-border bg-card"
                />
            ))}
        </section>
    );
}

export default function MisEvaluaciones() {
    const {
        evaluaciones,
        cargando,
        estaVacio,
        error,
        recargar,
        // Valores por defecto: así el componente funciona aunque el hook
        // (por ejemplo en pruebas) no entregue los estados extra.
        rendiciones = {},
        resultados = {},
        cargandoEstados = false,
        datosIncompletos = false,
    } = useEvaluacionesAsignadas();

    // Pestaña activa del filtro y texto del buscador.
    const [filtro, setFiltro] = useState<FiltroEvaluaciones>('todas');
    const [busqueda, setBusqueda] = useState('');

    // Estado calculado de cada evaluación (se hace una sola vez por render).
    const filas = evaluaciones.map((evaluacion) => ({
        evaluacion,
        calculado: calcularEstado(
            evaluacion,
            rendiciones[evaluacion.examen_id],
            resultados[evaluacion.examen_id],
        ),
    }));

    // Texto buscado, sin tildes ni mayúsculas.
    const textoBuscado = normalizarBusqueda(busqueda);

    // ¿La evaluación coincide con lo escrito en el buscador?
    const coincideConBusqueda = (evaluacion: EvaluacionAsignada) =>
        textoBuscado === '' ||
        normalizarBusqueda(
            `${evaluacion.titulo ?? ''} ${evaluacion.materia ?? ''} ${evaluacion.docente ?? ''}`,
        ).includes(textoBuscado);

    // Cantidad por pestaña (respetando el buscador).
    const cantidades = Object.fromEntries(
        FILTROS.map((opcion) => [
            opcion.valor,
            filas.filter(
                ({ evaluacion, calculado }) =>
                    coincideConBusqueda(evaluacion) &&
                    coincideConFiltro(opcion.valor, evaluacion, calculado),
            ).length,
        ]),
    ) as Record<FiltroEvaluaciones, number>;

    // Solo las que coinciden con la pestaña elegida y con el buscador.
    const visibles = filas.filter(
        ({ evaluacion, calculado }) =>
            coincideConBusqueda(evaluacion) &&
            coincideConFiltro(filtro, evaluacion, calculado),
    );

    // Primera evaluación con un intento abierto (para el aviso superior).
    const enCurso = filas.find(({ calculado }) => calculado.estado === 'en_curso');

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1600px] min-h-full space-y-5 p-3 sm:p-6">
            {cargando ? (
                <CargandoEvaluaciones />
            ) : error ? (
                <Alerta
                    tono="error"
                    titulo="No se pudieron cargar tus evaluaciones"
                    accion={
                        <button
                            type="button"
                            onClick={() => void recargar()}
                            disabled={cargando}
                            className="inline-flex items-center gap-2 rounded-lg border border-red-300 dark:border-red-800 bg-card px-3 py-2 text-sm font-medium text-red-900 dark:text-red-100 transition-colors hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50"
                        >
                            <RefreshCw className="size-4" aria-hidden="true" />
                            Intentar de nuevo
                        </button>
                    }
                >
                    {error}
                </Alerta>
            ) : estaVacio ? (
                <section className="rounded-xl border border-dashed border-input bg-card px-6 py-12 text-center">
                    <ClipboardList
                        className="mx-auto size-9 text-muted-foreground"
                        aria-hidden="true"
                    />
                    <h2 className="mt-3 break-words text-sm font-semibold text-foreground">
                        Todavía no tienes evaluaciones asignadas
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Las evaluaciones que te asignen aparecerán aquí.
                    </p>
                </section>
            ) : (
                <>
                    {/* Aviso: hay un intento abierto que conviene terminar. */}
                    {!cargandoEstados && enCurso && (
                        <Alerta
                            tono="aviso"
                            titulo="Tienes una evaluación en curso"
                            accion={
                                <Link
                                    href={ROUTES.estudiante.instruccionesEvaluacion(
                                        enCurso.evaluacion.examen_id,
                                    )}
                                    className="text-sm font-semibold text-amber-900 dark:text-amber-100 underline underline-offset-2"
                                >
                                    Continuar «{enCurso.evaluacion.titulo ?? 'Evaluación'}»
                                </Link>
                            }
                        >
                            Tu intento sigue abierto. Termínalo y entrégalo antes de que cierre la ventana de acceso.
                        </Alerta>
                    )}

                    {/* Aviso: no se pudieron confirmar las entregas. */}
                    {!cargandoEstados && datosIncompletos && (
                        <Alerta
                            tono="info"
                            titulo="No pudimos confirmar el estado de tus entregas"
                            accion={
                                <button
                                    type="button"
                                    onClick={() => void recargar()}
                                    className="inline-flex items-center gap-2 text-sm font-semibold text-blue-900 dark:text-blue-100 underline underline-offset-2"
                                >
                                    <RefreshCw className="size-4" aria-hidden="true" />
                                    Actualizar
                                </button>
                            }
                        >
                            Algunas evaluaciones podrían aparecer como disponibles aunque ya las entregaste.
                        </Alerta>
                    )}

                    {/* Buscador + filtros: los filtros se acomodan en varias filas
                        (sin barra de desplazamiento) en pantallas pequeñas. */}
                    <div className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
                        <div className="relative">
                            <Search
                                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <input
                                type="search"
                                value={busqueda}
                                onChange={(evento) => setBusqueda(evento.target.value)}
                                placeholder="Buscar por evaluación, materia o docente"
                                aria-label="Buscar evaluaciones"
                                className="min-h-11 w-full rounded-lg border border-input bg-background pr-10 pl-9 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
                            />
                            {busqueda && (
                                <button
                                    type="button"
                                    onClick={() => setBusqueda('')}
                                    aria-label="Borrar búsqueda"
                                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                                >
                                    <X className="size-4" aria-hidden="true" />
                                </button>
                            )}
                        </div>

                        {/* Pantallas angostas: una sola lista desplegable (compacto, sin deslizar). */}
                        <label className="block @min-[720px]:hidden">
                            <span className="sr-only">Filtrar por estado</span>
                            <select
                                value={filtro}
                                onChange={(evento) =>
                                    setFiltro(evento.target.value as FiltroEvaluaciones)
                                }
                                className="min-h-11 w-full rounded-lg border border-input bg-background px-3 text-sm font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                            >
                                {FILTROS.map((opcion) => (
                                    <option key={opcion.valor} value={opcion.valor}>
                                        {opcion.etiqueta} ({cantidades[opcion.valor]})
                                    </option>
                                ))}
                            </select>
                        </label>

                        {/* Pantallas anchas: filtros en una fila. */}
                        <div
                            role="tablist"
                            aria-label="Filtrar evaluaciones por estado"
                            className="hidden flex-wrap gap-2 @min-[720px]:flex"
                        >
                            {FILTROS.map((opcion) => {
                                const activa = opcion.valor === filtro;

                                return (
                                    <button
                                        key={opcion.valor}
                                        type="button"
                                        role="tab"
                                        aria-selected={activa}
                                        onClick={() => setFiltro(opcion.valor)}
                                        className={[
                                            'inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                                            activa
                                                ? 'border-blue-300 bg-blue-100 text-blue-700 dark:border-blue-700 dark:bg-blue-950 dark:text-blue-200'
                                                : 'border-border text-muted-foreground hover:bg-muted hover:text-foreground',
                                        ].join(' ')}
                                    >
                                        {opcion.etiqueta}
                                        <span
                                            className={[
                                                'rounded-full px-1.5 text-[10px] tabular-nums',
                                                activa
                                                    ? 'bg-blue-200/70 dark:bg-blue-900'
                                                    : 'bg-muted',
                                            ].join(' ')}
                                        >
                                            {cantidades[opcion.valor]}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {visibles.length === 0 ? (
                        <section
                            role="status"
                            className="rounded-xl border border-dashed border-input bg-card px-6 py-10 text-center"
                        >
                            <CheckCircle2
                                className="mx-auto size-8 text-muted-foreground"
                                aria-hidden="true"
                            />
                            <p className="mt-3 text-sm font-semibold text-foreground">
                                {busqueda
                                    ? 'No encontramos evaluaciones con esa búsqueda'
                                    : 'No hay evaluaciones en esta categoría'}
                            </p>
                            <button
                                type="button"
                                onClick={() => {
                                    setFiltro('todas');
                                    setBusqueda('');
                                }}
                                className="mt-2 text-sm font-medium text-primary hover:underline"
                            >
                                Ver todas
                            </button>
                        </section>
                    ) : (
                        <section
                            aria-label="Evaluaciones asignadas"
                            role="tabpanel"
                            className="space-y-3"
                        >
                            {visibles.map(({ evaluacion, calculado }) => (
                                <TarjetaEvaluacion
                                    key={evaluacion.examen_id}
                                    evaluacion={evaluacion}
                                    calculado={calculado}
                                    cargandoEstados={cargandoEstados}
                                />
                            ))}
                        </section>
                    )}
                </>
            )}
        </main>
    );
}
