'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import {
    ArrowLeft,
    BookOpen,
    CircleAlert,
    CircleCheck,
    Lightbulb,
    LockKeyhole,
    RefreshCw,
    TrendingUp,
} from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import type {
    EstadoInciso,
    IncisoRetroalimentacion,
    NivelDesempeno,
    RespuestaCorrecta,
} from '../retroalimentacion.types';
import { useRetroalimentacion } from '../useRetroalimentacion';

const formato = (valor: string | number | null): string => {
    if (valor === null) return '—';
    const numero = Number(valor);
    return Number.isFinite(numero)
        ? numero.toLocaleString('es-BO', { maximumFractionDigits: 2 })
        : '—';
};

const CLASES_NIVEL: Record<NivelDesempeno, string> = {
    fortaleza:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
    en_proceso:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
    dificultad:
        'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300',
};

const CLASES_ESTADO: Record<EstadoInciso, string> = {
    correcto:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300',
    parcial:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300',
    incorrecto:
        'border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300',
    sin_respuesta:
        'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300',
};

const ETIQUETA_ESTADO: Record<EstadoInciso, string> = {
    correcto: 'Correcto',
    parcial: 'Parcial',
    incorrecto: 'Incorrecto',
    sin_respuesta: 'Sin respuesta',
};

const CLASE_BARRA: Record<NivelDesempeno, string> = {
    fortaleza: 'bg-emerald-500',
    en_proceso: 'bg-amber-500',
    dificultad: 'bg-red-500',
};

function InsigniaNivel({
    nivel,
    etiqueta,
}: {
    nivel: NivelDesempeno | null;
    etiqueta: string;
}) {
    const clase = nivel
        ? CLASES_NIVEL[nivel]
        : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-300';

    return (
        <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${clase}`}
        >
            {etiqueta}
        </span>
    );
}

function InsigniaEstado({ estado }: { estado: EstadoInciso }) {
    return (
        <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${CLASES_ESTADO[estado]}`}
        >
            {ETIQUETA_ESTADO[estado]}
        </span>
    );
}

function BloqueSolucion({ solucion }: { solucion: RespuestaCorrecta }) {
    const tieneSolucion =
        solucion.opciones_correctas.length > 0 ||
        solucion.valor_correcto !== null ||
        solucion.solucion_referencia !== null;

    if (!tieneSolucion) return null;

    return (
        <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100">
            <p className="text-[11px] font-semibold uppercase tracking-wide">
                Solución autorizada
            </p>
            {solucion.opciones_correctas.length > 0 && (
                <p className="mt-1">
                    <strong>
                        {solucion.opciones_correctas.length > 1
                            ? 'Opciones correctas:'
                            : 'Opción correcta:'}
                    </strong>{' '}
                    {solucion.opciones_correctas
                        .map(
                            (opcion) =>
                                `${opcion.nro_opcion}. ${opcion.texto_opcion}`,
                        )
                        .join(' · ')}
                </p>
            )}
            {solucion.valor_correcto !== null && (
                <p className="mt-1">
                    <strong>Valor correcto:</strong> {solucion.valor_correcto}
                    {solucion.tolerancia
                        ? ` (tolerancia: ${solucion.tolerancia})`
                        : ''}
                </p>
            )}
            {solucion.solucion_referencia && (
                <p className="mt-1 whitespace-pre-wrap">
                    <strong>Solución de referencia / rúbrica:</strong>{' '}
                    {solucion.solucion_referencia}
                </p>
            )}
        </div>
    );
}

interface GrupoPregunta {
    pregunta_id: number;
    orden: number;
    enunciado: string;
    nombre_tema: string;
    explicacion: string | null;
    incisos: IncisoRetroalimentacion[];
}

function agruparPorPregunta(
    incisos: IncisoRetroalimentacion[],
): GrupoPregunta[] {
    const grupos = new Map<number, GrupoPregunta>();

    for (const inciso of incisos) {
        const grupo = grupos.get(inciso.pregunta_id) ?? {
            pregunta_id: inciso.pregunta_id,
            orden: inciso.orden,
            enunciado: inciso.enunciado,
            nombre_tema: inciso.nombre_tema,
            explicacion: null,
            incisos: [],
        };

        // La explicación es de la pregunta, no del inciso: se muestra una vez.
        if (grupo.explicacion === null && inciso.explicacion !== null) {
            grupo.explicacion = inciso.explicacion;
        }

        grupo.incisos.push(inciso);
        grupos.set(inciso.pregunta_id, grupo);
    }

    return [...grupos.values()].sort((a, b) => a.orden - b.orden);
}

export default function RetroalimentacionEstudiante({
    examenId,
}: {
    examenId: number;
}) {
    const { datos, cargando, error, recargar } =
        useRetroalimentacion(examenId);

    const grupos = useMemo(
        () => agruparPorPregunta(datos?.incisos ?? []),
        [datos],
    );

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-6xl space-y-5 p-3 text-foreground sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                    <h1 className="mt-1 text-2xl font-bold">
                        Retroalimentación personalizada
                    </h1>
                    {datos && (
                        <p className="mt-1 break-words text-sm text-muted-foreground">
                            {datos.titulo ?? `Evaluación #${datos.examen_id}`}
                            {datos.materia ? ` — ${datos.materia}` : ''}
                        </p>
                    )}
                </div>
                <Link
                    href={ROUTES.estudiante.resultadoDetalle(examenId)}
                    className="inline-flex items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted"
                >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                    Volver al resultado
                </Link>
            </div>

            {error && (
                <Alerta
                    tono="error"
                    titulo="No se pudo cargar la retroalimentación"
                    accion={
                        <button
                            type="button"
                            onClick={() => void recargar()}
                            className="inline-flex items-center gap-2 text-sm font-semibold text-red-900 underline underline-offset-2 dark:text-red-100"
                        >
                            <RefreshCw className="size-4" aria-hidden="true" />
                            Intentar de nuevo
                        </button>
                    }
                >
                    {error}
                </Alerta>
            )}

            {cargando ? (
                <p role="status" className="text-sm text-muted-foreground">
                    Analizando tus respuestas…
                </p>
            ) : (
                datos && (
                    <>
                        <section
                            aria-label="Resumen de la retroalimentación"
                            className="grid gap-3 @min-[440px]:grid-cols-2 @min-[820px]:grid-cols-4"
                        >
                            <StatCard
                                etiqueta="Porcentaje general"
                                valor={
                                    datos.resumen.porcentaje_general === null
                                        ? '—'
                                        : `${datos.resumen.porcentaje_general}%`
                                }
                                icono={TrendingUp}
                                tono="blue"
                            />
                            <StatCard
                                etiqueta="Temas evaluados"
                                valor={datos.resumen.temas_evaluados}
                                icono={BookOpen}
                                tono="indigo"
                            />
                            <StatCard
                                etiqueta="Fortalezas"
                                valor={datos.resumen.fortalezas}
                                icono={CircleCheck}
                                tono="emerald"
                            />
                            <StatCard
                                etiqueta="Temas por reforzar"
                                valor={datos.resumen.dificultades}
                                icono={CircleAlert}
                                tono="amber"
                            />
                        </section>

                        <Card className="p-5">
                            <CardHeader
                                titulo="Tu calificación publicada"
                                descripcion={`Nota final ${formato(datos.nota_final)} de ${formato(datos.puntaje_total)} · Publicada el ${new Date(datos.fecha_publicacion).toLocaleString('es-BO')}`}
                            />
                            <div className="mt-4 grid gap-3 text-sm @min-[640px]:grid-cols-3">
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Preguntas
                                    </p>
                                    <p className="mt-1 font-semibold">
                                        {
                                            datos.resumen
                                                .preguntas_con_puntaje_completo
                                        }{' '}
                                        con puntaje completo de{' '}
                                        {datos.resumen.preguntas_totales}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Incisos correctos
                                    </p>
                                    <p className="mt-1 font-semibold">
                                        {datos.resumen.incisos_correctos} de{' '}
                                        {datos.resumen.incisos_totales}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Para revisar
                                    </p>
                                    <p className="mt-1 font-semibold">
                                        {datos.resumen.incisos_parciales +
                                            datos.resumen.incisos_incorrectos +
                                            datos.resumen
                                                .incisos_sin_respuesta}{' '}
                                        incisos con errores o sin respuesta
                                    </p>
                                </div>
                            </div>
                        </Card>

                        {!datos.respuestas_correctas_disponibles && (
                            <Alerta
                                tono="info"
                                titulo="Soluciones aún no autorizadas"
                            >
                                Las explicaciones se basan en tus puntajes y en
                                la retroalimentación de tu docente. Las
                                respuestas correctas y soluciones de referencia
                                aparecerán cuando el docente las autorice.
                            </Alerta>
                        )}

                        <Card className="p-5">
                            <CardHeader
                                titulo="Desempeño por tema"
                                descripcion="Fortaleza ≥ 70% · En proceso 50–69% · Por reforzar < 50%"
                            />
                            {datos.temas.length === 0 ? (
                                <p className="mt-4 text-sm text-muted-foreground">
                                    No hay temas con puntaje suficiente para
                                    analizar.
                                </p>
                            ) : (
                                <div className="mt-4 space-y-5">
                                    {datos.temas.map((tema) => (
                                        <div key={tema.tema_id}>
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <p className="font-semibold">
                                                    {tema.nombre_tema}
                                                </p>
                                                <InsigniaNivel
                                                    nivel={tema.nivel}
                                                    etiqueta={tema.etiqueta}
                                                />
                                            </div>
                                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className={`h-full rounded-full ${
                                                        tema.nivel
                                                            ? CLASE_BARRA[
                                                                  tema.nivel
                                                              ]
                                                            : 'bg-slate-400'
                                                    }`}
                                                    style={{
                                                        width: `${Math.min(
                                                            100,
                                                            Math.max(
                                                                0,
                                                                tema.porcentaje ??
                                                                    0,
                                                            ),
                                                        )}%`,
                                                    }}
                                                />
                                            </div>
                                            <div className="mt-1.5 flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                                                <span>
                                                    {tema.preguntas}{' '}
                                                    {tema.preguntas === 1
                                                        ? 'pregunta'
                                                        : 'preguntas'}
                                                </span>
                                                <span>
                                                    {formato(
                                                        tema.puntaje_obtenido,
                                                    )}{' '}
                                                    /{' '}
                                                    {formato(tema.puntaje_max)}{' '}
                                                    pts ·{' '}
                                                    {tema.porcentaje === null
                                                        ? '—'
                                                        : `${tema.porcentaje}%`}
                                                </span>
                                            </div>
                                            <p className="mt-2 text-sm text-muted-foreground">
                                                {tema.recomendacion}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>

                        <Card className="p-5">
                            <CardHeader
                                titulo="Recomendaciones de estudio"
                                descripcion="Sugerencias generadas a partir de tus resultados por tema."
                            />
                            <ul className="mt-3 space-y-2">
                                {datos.recomendaciones.map(
                                    (recomendacion, indice) => (
                                        <li
                                            key={`${indice}-${recomendacion}`}
                                            className="flex gap-3 rounded-lg border border-border bg-muted px-4 py-3 text-sm"
                                        >
                                            <Lightbulb
                                                className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400"
                                                aria-hidden="true"
                                            />
                                            <span>{recomendacion}</span>
                                        </li>
                                    ),
                                )}
                            </ul>
                        </Card>

                        <Card className="p-5">
                            <CardHeader
                                titulo="Revisión de tus respuestas"
                                descripcion="Explicaciones de los incisos donde perdiste puntos o dejaste preguntas sin responder."
                            />
                            {grupos.length === 0 ? (
                                <p className="mt-4 text-sm text-muted-foreground">
                                    No hay incisos registrados para esta
                                    evaluación.
                                </p>
                            ) : (
                                <div className="mt-4 space-y-4">
                                    {grupos.map((grupo) => (
                                        <article
                                            key={grupo.pregunta_id}
                                            className="rounded-xl border border-border p-4"
                                        >
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <h3 className="min-w-0 break-words font-semibold">
                                                    P{grupo.orden}.{' '}
                                                    {grupo.enunciado}
                                                </h3>
                                                <span className="shrink-0 rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">
                                                    {grupo.nombre_tema}
                                                </span>
                                            </div>

                                            {grupo.explicacion && (
                                                <p className="mt-2 rounded-lg bg-blue-50 p-3 text-sm text-blue-900 dark:bg-blue-950/40 dark:text-blue-100">
                                                    <strong>
                                                        Explicación:
                                                    </strong>{' '}
                                                    {grupo.explicacion}
                                                </p>
                                            )}

                                            <div className="mt-3 space-y-3">
                                                {grupo.incisos.map((inciso) => (
                                                    <div
                                                        key={`${inciso.pregunta_id}-${inciso.letra}`}
                                                        className="rounded-lg bg-muted p-3 text-sm"
                                                    >
                                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                                            <p className="min-w-0 break-words font-semibold">
                                                                Inciso{' '}
                                                                {inciso.letra}:{' '}
                                                                {
                                                                    inciso.enunciado_inciso
                                                                }
                                                            </p>
                                                            <div className="flex shrink-0 items-center gap-2">
                                                                <InsigniaEstado
                                                                    estado={
                                                                        inciso.estado
                                                                    }
                                                                />
                                                                <span className="font-semibold">
                                                                    {formato(
                                                                        inciso.puntaje_obtenido,
                                                                    )}{' '}
                                                                    /{' '}
                                                                    {formato(
                                                                        inciso.puntaje_max,
                                                                    )}
                                                                </span>
                                                            </div>
                                                        </div>

                                                        {inciso.respuesta_estudiante && (
                                                            <p className="mt-2 whitespace-pre-wrap">
                                                                <strong>
                                                                    Tu
                                                                    respuesta:
                                                                </strong>{' '}
                                                                {
                                                                    inciso.respuesta_estudiante
                                                                }
                                                            </p>
                                                        )}

                                                        {inciso.explicacion_error && (
                                                            <p
                                                                className={`mt-2 whitespace-pre-wrap ${
                                                                    inciso.estado ===
                                                                    'parcial'
                                                                        ? 'text-amber-800 dark:text-amber-200'
                                                                        : 'text-red-800 dark:text-red-200'
                                                                }`}
                                                            >
                                                                {
                                                                    inciso.explicacion_error
                                                                }
                                                            </p>
                                                        )}

                                                        {inciso.retroalimentacion && (
                                                            <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                                                                <strong className="text-foreground">
                                                                    Comentario
                                                                    del docente:
                                                                </strong>{' '}
                                                                {
                                                                    inciso.retroalimentacion
                                                                }
                                                            </p>
                                                        )}

                                                        {inciso.respuesta_correcta && (
                                                            <BloqueSolucion
                                                                solucion={
                                                                    inciso.respuesta_correcta
                                                                }
                                                            />
                                                        )}
                                                    </div>
                                                ))}
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </Card>

                        {!datos.respuestas_correctas_disponibles && (
                            <section className="flex items-center gap-3 rounded-xl border border-border bg-muted p-5">
                                <LockKeyhole
                                    className="size-5 shrink-0 text-muted-foreground"
                                    aria-hidden="true"
                                />
                                <div>
                                    <h2 className="font-semibold">
                                        Contenido restringido
                                    </h2>
                                    <p className="text-xs text-muted-foreground">
                                        Las soluciones de referencia solo se
                                        muestran si el docente las autoriza.
                                    </p>
                                </div>
                            </section>
                        )}
                    </>
                )
            )}
        </main>
    );
}
