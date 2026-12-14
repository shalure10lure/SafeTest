'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Sparkles } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import BotonVolver from '@/components/ui/BotonVolver';
import { Badge, Card, CardHeader } from '@/components/ui/Card';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

import { fechaHora, nota, tamano } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { IntegranteSeguimiento, SeguimientoEquipo } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacionId: number;
    equipoId: number;
}

const ETIQUETA_TAREA = { pendiente: 'Pendiente', en_proceso: 'En proceso', completada: 'Completada' } as const;

export default function SeguimientoEquipoView({ evaluacionId, equipoId }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const { datos: cargado, error, recargar } = useCargaPanel(
        () => servicio.seguimiento(evaluacionId, equipoId),
        'No se pudo cargar el seguimiento del equipo',
        `${evaluacionId}-${equipoId}`,
    );
    // Cada acción devuelve el seguimiento actualizado; reemplaza al cargado.
    const [local, setDatos] = useState<SeguimientoEquipo | null>(null);
    const datos = local ?? cargado;

    // Mientras la IA trabaja se consulta el estado cada pocos segundos.
    const iaProcesando = datos?.calificacion.ia.estado === 'procesando';
    useEffect(() => {
        if (!iaProcesando) return;
        const temporizador = setInterval(() => {
            setDatos(null);
            void recargar();
        }, 3000);
        return () => clearInterval(temporizador);
    }, [iaProcesando, recargar]);

    if (error && !datos) return <Alerta tono="error" titulo="No se pudo cargar el seguimiento">{error}</Alerta>;
    if (!datos) return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando equipo…</p>;

    const { evaluacion, calificacion, entrega } = datos;
    const usaDocumento = evaluacion.modalidad !== 'preguntas';
    const usaPreguntas = evaluacion.modalidad !== 'documento';
    const ia = calificacion.ia;
    const volver = `${ROUTES.docente.evaluacionGrupal(evaluacionId)}?tab=calificaciones`;

    return (
        <div className="space-y-6">
            <BotonVolver href={volver}>Volver al seguimiento</BotonVolver>

            <header>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{datos.equipo.nombre}</h1>
                <p className="text-sm text-muted-foreground">{evaluacion.titulo}</p>
            </header>

            {/* ----------------- Nota del equipo ----------------- */}
            <NotaEquipo
                key={`${calificacion.nota_grupal}-${calificacion.observaciones}`}
                datos={datos}
                ocupado={ocupado}
                onGuardar={async (valor, observaciones) => {
                    const nuevo = await ejecutar(
                        () => servicio.calificarEquipo(evaluacionId, equipoId, valor, observaciones),
                        'No se pudo guardar la nota del equipo',
                        'Nota del equipo guardada.',
                    );
                    if (nuevo) setDatos(nuevo);
                }}
            />

            {/* ----------------- Documento + IA ----------------- */}
            {usaDocumento && (
                <Card className="space-y-4 p-5">
                    <CardHeader titulo="Documento entregado" descripcion="Una entrega oficial por equipo." />
                    {entrega ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
                            <div className="min-w-0 text-sm">
                                <p className="truncate font-medium">{entrega.nombre_archivo}</p>
                                <p className="text-xs text-muted-foreground">
                                    {tamano(entrega.tamano_bytes)} · entregado {fechaHora(entrega.entregado_en)}
                                    {entrega.entregado_por ? ` por ${entrega.entregado_por}` : ''} · versión {entrega.version}
                                </p>
                            </div>
                            <button
                                type="button"
                                className={FORM_SECONDARY}
                                onClick={() =>
                                    void ejecutar(
                                        () => servicio.descargarEntrega(evaluacionId, equipoId, entrega.nombre_archivo),
                                        'No se pudo descargar el documento',
                                    )
                                }
                            >
                                <Download className="size-4" aria-hidden="true" /> Descargar
                            </button>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">El equipo todavía no entregó su documento.</p>
                    )}

                    {entrega && !entrega.tiene_texto && (
                        <Alerta tono="aviso" titulo="No se pudo leer el texto del documento">
                            Probablemente es un PDF escaneado. La IA no puede analizarlo: corrígelo manualmente.
                        </Alerta>
                    )}

                    {entrega?.tiene_texto && (
                        <div className="space-y-3 border-t border-border pt-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="flex items-center gap-2 text-sm font-semibold">
                                    <Sparkles className="size-4 text-primary" aria-hidden="true" /> Propuesta de la IA
                                </h3>
                                {ia.estado !== 'procesando' && (
                                    <button
                                        type="button"
                                        className={FORM_SECONDARY}
                                        disabled={ocupado}
                                        onClick={async () => {
                                            const nuevo = await ejecutar(
                                                () => servicio.solicitarIa(evaluacionId, equipoId),
                                                'No se pudo solicitar la corrección con IA',
                                            );
                                            if (nuevo) setDatos(nuevo);
                                        }}
                                    >
                                        {ia.estado === 'sin_solicitar' ? 'Corregir con IA' : 'Pedir nueva revisión'}
                                    </button>
                                )}
                            </div>

                            {ia.estado === 'procesando' && (
                                <p className="text-sm text-muted-foreground" role="status" aria-live="polite">
                                    La IA está revisando el documento… puede tardar hasta un minuto.
                                </p>
                            )}
                            {ia.estado === 'error' && (
                                <Alerta tono="error" titulo="La IA no pudo corregir el documento">
                                    {ia.mensaje_error ?? 'Inténtalo de nuevo o corrige manualmente.'}
                                </Alerta>
                            )}
                            {ia.estado === 'lista' && ia.puntaje !== null && (
                                <div className="space-y-3 rounded-lg border border-border bg-muted/40 p-4">
                                    {ia.desactualizada && (
                                        <Alerta tono="aviso" titulo="El equipo cambió su entrega después de esta revisión">
                                            Pide una nueva revisión para que la propuesta corresponda al documento actual.
                                        </Alerta>
                                    )}
                                    <p className="text-sm">
                                        Nota propuesta: <strong className="text-2xl tabular-nums">{nota(ia.puntaje)}</strong>
                                        <span className="text-muted-foreground"> / 100</span>
                                        {ia.confianza !== null && (
                                            <span className="ml-3 text-xs text-muted-foreground">
                                                confianza {Math.round(ia.confianza * 100)}%
                                            </span>
                                        )}
                                    </p>
                                    {ia.valoracion && <p className="text-sm font-medium">{ia.valoracion}</p>}
                                    {ia.explicacion && <p className="whitespace-pre-line text-sm">{ia.explicacion}</p>}
                                    {ia.errores.length > 0 && (
                                        <ul className="list-disc space-y-1 pl-5 text-sm">
                                            {ia.errores.map((e, i) => (
                                                <li key={`${e.tipo}-${i}`}>{e.descripcion}</li>
                                            ))}
                                        </ul>
                                    )}
                                    <p className="text-xs text-muted-foreground">
                                        Es solo una propuesta para tu revisión. No cuenta como nota hasta que la aceptes o la
                                        edites arriba.
                                    </p>
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            className={FORM_PRIMARY}
                                            disabled={ocupado}
                                            onClick={async () => {
                                                const nuevo = await ejecutar(
                                                    () => servicio.aceptarIa(evaluacionId, equipoId),
                                                    'No se pudo aceptar la propuesta',
                                                    'Propuesta aceptada como nota del equipo.',
                                                );
                                                if (nuevo) setDatos(nuevo);
                                            }}
                                        >
                                            Aceptar propuesta
                                        </button>
                                        <button
                                            type="button"
                                            className={FORM_SECONDARY}
                                            disabled={ocupado}
                                            onClick={async () => {
                                                const nuevo = await ejecutar(
                                                    () => servicio.descartarIa(evaluacionId, equipoId),
                                                    'No se pudo descartar la propuesta',
                                                    'Propuesta descartada.',
                                                );
                                                if (nuevo) setDatos(nuevo);
                                            }}
                                        >
                                            Descartar y calificar manualmente
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </Card>
            )}

            {/* ----------------- Preguntas ----------------- */}
            {usaPreguntas && (
                <Card className="space-y-4 p-5">
                    <CardHeader
                        titulo="Respuestas a las preguntas"
                        descripcion={
                            evaluacion.modo_respuesta === 'colaborativa'
                                ? 'Respuesta conjunta del equipo.'
                                : 'Respuesta de cada integrante.'
                        }
                    />
                    {datos.sugerencia_preguntas_equipo && (
                        <SugerenciaTexto s={datos.sugerencia_preguntas_equipo} texto="Sugerencia para la nota del equipo" />
                    )}
                    {datos.preguntas.map((pregunta, indice) => (
                        <div key={pregunta.id} className="space-y-3 rounded-lg border border-border p-4">
                            <p className="text-sm font-semibold">
                                {indice + 1}. {pregunta.enunciado}{' '}
                                <span className="font-normal text-muted-foreground">({nota(pregunta.puntaje_max)} pts)</span>
                            </p>
                            {pregunta.respuestas.length === 0 && (
                                <p className="text-sm text-muted-foreground">Sin respuesta todavía.</p>
                            )}
                            {pregunta.respuestas.map((respuesta) => (
                                <FilaRespuesta
                                    key={`${respuesta.id}-${respuesta.puntaje}-${respuesta.retroalimentacion}`}
                                    respuesta={respuesta}
                                    maximo={pregunta.puntaje_max}
                                    ocupado={ocupado}
                                    onGuardar={async (puntaje, texto) => {
                                        const nuevo = await ejecutar(
                                            () => servicio.calificarRespuesta(evaluacionId, respuesta.id, puntaje, texto),
                                            'No se pudo guardar el puntaje',
                                            'Puntaje guardado.',
                                        );
                                        if (nuevo) setDatos(nuevo);
                                    }}
                                />
                            ))}
                        </div>
                    ))}
                </Card>
            )}

            {/* ----------------- Integrantes ----------------- */}
            <Card className="space-y-4 p-5">
                <CardHeader
                    titulo="Aporte individual"
                    descripcion="La nota individual mide el aporte y los conocimientos de cada estudiante."
                />
                <Alerta tono="info" titulo="Las evidencias apoyan tu decisión, no la reemplazan">
                    Tener más acciones registradas no significa haber trabajado mejor: los números de abajo son orientativos.
                </Alerta>
                {datos.integrantes.map((integrante) => (
                    <FilaIntegrante
                        key={`${integrante.estudiante_id}-${integrante.nota_individual}-${integrante.observaciones_individual}`}
                        integrante={integrante}
                        pares={evaluacion.evaluacion_pares}
                        ocupado={ocupado}
                        onGuardar={async (valor, observaciones) => {
                            const nuevo = await ejecutar(
                                () => servicio.calificarIndividual(evaluacionId, integrante.estudiante_id, valor, observaciones),
                                'No se pudo guardar la nota individual',
                                `Nota de ${integrante.nombre_completo} guardada.`,
                            );
                            if (nuevo) setDatos(nuevo);
                        }}
                    />
                ))}
            </Card>

            {/* ----------------- Tareas y actividad ----------------- */}
            <div className="grid gap-4 lg:grid-cols-2">
                <Card className="space-y-3 p-5">
                    <CardHeader titulo="Tareas del equipo" />
                    {datos.tareas.length === 0 && <p className="text-sm text-muted-foreground">No registraron tareas.</p>}
                    <ul className="divide-y divide-border">
                        {datos.tareas.map((t) => (
                            <li key={t.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                                <span className="min-w-0">
                                    {t.titulo}
                                    <span className="block text-xs text-muted-foreground">{t.asignada_a ?? 'Sin responsable'}</span>
                                </span>
                                <Badge tono={t.estado === 'completada' ? 'emerald' : t.estado === 'en_proceso' ? 'blue' : 'slate'}>
                                    {ETIQUETA_TAREA[t.estado]}
                                </Badge>
                            </li>
                        ))}
                    </ul>
                </Card>
                <Card className="space-y-3 p-5">
                    <CardHeader titulo="Historial de actividad" descripcion="Evidencia de participación (más reciente primero)." />
                    {datos.actividad.length === 0 && <p className="text-sm text-muted-foreground">Sin actividad registrada.</p>}
                    <ul className="max-h-96 divide-y divide-border overflow-y-auto">
                        {datos.actividad.map((a) => (
                            <li key={a.id} className="py-2 text-sm">
                                <span className="font-medium">{a.estudiante ?? 'Sistema'}</span> {a.detalle.charAt(0).toLowerCase() + a.detalle.slice(1)}
                                <span className="block text-xs text-muted-foreground">{fechaHora(a.fecha)}</span>
                            </li>
                        ))}
                    </ul>
                </Card>
            </div>
        </div>
    );
}

/* ------------------------------------------------------------------ */

function SugerenciaTexto({ s, texto }: { s: { porcentaje: number | null; calificadas: number; total: number }; texto: string }) {
    return (
        <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
            {s.porcentaje !== null
                ? `${texto}: ${nota(s.porcentaje)} / 100 según los puntajes de las preguntas.`
                : `${texto}: califica todas las preguntas para ver el porcentaje (${s.calificadas}/${s.total} calificadas).`}
        </p>
    );
}

function NotaEquipo({
    datos,
    ocupado,
    onGuardar,
}: {
    datos: SeguimientoEquipo;
    ocupado: boolean;
    onGuardar: (nota: number, observaciones: string) => void;
}) {
    const { calificacion, evaluacion } = datos;
    const [valor, setValor] = useState(calificacion.nota_grupal === null ? '' : String(calificacion.nota_grupal));
    const [observaciones, setObservaciones] = useState(calificacion.observaciones ?? '');
    const [error, setError] = useState('');
    const origen = { manual: 'puesta por ti', ia: 'aceptada de la IA', ia_editada: 'propuesta de la IA, editada por ti' } as const;

    const guardar = () => {
        const numero = Number(valor);
        if (valor.trim() === '' || !Number.isFinite(numero) || numero < 0 || numero > 100) {
            return setError('Escribe una nota entre 0 y 100.');
        }
        setError('');
        onGuardar(numero, observaciones);
    };

    return (
        <Card className="space-y-3 p-5">
            <CardHeader
                titulo="Nota del equipo"
                descripcion={`Cuenta el ${evaluacion.ponderacion_grupal}% de la nota final de cada integrante.`}
            />
            {datos.sugerencia_preguntas_equipo && evaluacion.modalidad === 'preguntas' && (
                <SugerenciaTexto s={datos.sugerencia_preguntas_equipo} texto="Sugerencia" />
            )}
            {error && <Alerta tono="error" titulo={error} />}
            <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
                <label className="text-sm font-medium">
                    Nota (0–100)
                    <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        className={FORM_INPUT}
                        value={valor}
                        onChange={(e) => setValor(e.target.value)}
                    />
                </label>
                <label className="text-sm font-medium">
                    Observaciones para el equipo
                    <textarea
                        className={`${FORM_INPUT} min-h-20`}
                        maxLength={4000}
                        value={observaciones}
                        onChange={(e) => setObservaciones(e.target.value)}
                    />
                </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                    {calificacion.nota_origen ? `Nota ${origen[calificacion.nota_origen]}.` : 'Aún sin calificar.'}
                </p>
                <button type="button" className={FORM_PRIMARY} disabled={ocupado} onClick={guardar}>
                    Guardar nota del equipo
                </button>
            </div>
        </Card>
    );
}

function FilaRespuesta({
    respuesta,
    maximo,
    ocupado,
    onGuardar,
}: {
    respuesta: SeguimientoEquipo['preguntas'][number]['respuestas'][number];
    maximo: number;
    ocupado: boolean;
    onGuardar: (puntaje: number, retroalimentacion: string) => void;
}) {
    const [puntaje, setPuntaje] = useState(respuesta.puntaje === null ? '' : String(respuesta.puntaje));
    const [texto, setTexto] = useState(respuesta.retroalimentacion ?? '');
    const [error, setError] = useState('');
    const referencia = useRef<HTMLInputElement>(null);

    const guardar = () => {
        const numero = Number(puntaje);
        if (puntaje.trim() === '' || !Number.isFinite(numero) || numero < 0 || numero > maximo) {
            setError(`El puntaje va de 0 a ${maximo}.`);
            referencia.current?.focus();
            return;
        }
        setError('');
        onGuardar(numero, texto);
    };

    return (
        <div className="space-y-2 rounded-md bg-muted/40 p-3">
            {respuesta.autor && (
                <p className="text-xs font-medium text-muted-foreground">
                    {respuesta.estudiante_id === null ? 'Última edición de' : 'Respuesta de'} {respuesta.autor}
                </p>
            )}
            <p className="whitespace-pre-wrap text-sm">{respuesta.texto || <em className="text-muted-foreground">(vacía)</em>}</p>
            <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs font-medium">
                    Puntaje (máx. {nota(maximo)})
                    <input
                        ref={referencia}
                        type="number"
                        min={0}
                        max={maximo}
                        step={0.25}
                        className={`${FORM_INPUT} w-28`}
                        value={puntaje}
                        aria-invalid={error ? true : undefined}
                        onChange={(e) => setPuntaje(e.target.value)}
                    />
                </label>
                <label className="min-w-48 flex-1 text-xs font-medium">
                    Comentario
                    <input className={FORM_INPUT} maxLength={4000} value={texto} onChange={(e) => setTexto(e.target.value)} />
                </label>
                <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={guardar}>
                    Guardar
                </button>
            </div>
            {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
        </div>
    );
}

function FilaIntegrante({
    integrante,
    pares,
    ocupado,
    onGuardar,
}: {
    integrante: IntegranteSeguimiento;
    pares: boolean;
    ocupado: boolean;
    onGuardar: (nota: number, observaciones: string) => void;
}) {
    const [valor, setValor] = useState(integrante.nota_individual === null ? '' : String(integrante.nota_individual));
    const [observaciones, setObservaciones] = useState(integrante.observaciones_individual ?? '');
    const [error, setError] = useState('');

    const guardar = () => {
        const numero = Number(valor);
        if (valor.trim() === '' || !Number.isFinite(numero) || numero < 0 || numero > 100) {
            return setError('Escribe una nota entre 0 y 100.');
        }
        setError('');
        onGuardar(numero, observaciones);
    };

    return (
        <div className="space-y-3 rounded-lg border border-border p-4">
            <div>
                <h3 className="text-sm font-semibold">{integrante.nombre_completo}</h3>
                <p className="text-xs text-muted-foreground">{integrante.correo}</p>
            </div>

            <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                <Dato etiqueta="Acciones registradas" valor={String(integrante.acciones)} />
                <Dato
                    etiqueta="Tareas completadas"
                    valor={`${integrante.tareas_completadas}/${integrante.tareas_asignadas}`}
                />
                {pares && (
                    <>
                        <Dato
                            etiqueta="Valoración de compañeros"
                            valor={
                                integrante.valoracion_companeros === null
                                    ? '—'
                                    : `${nota(integrante.valoracion_companeros)} / 5 (${integrante.cantidad_valoraciones})`
                            }
                        />
                        <Dato etiqueta="Autoevaluación" valor={integrante.autoevaluacion === null ? '—' : `${integrante.autoevaluacion} / 5`} />
                    </>
                )}
            </dl>

            {integrante.sugerencia_preguntas && (
                <SugerenciaTexto s={integrante.sugerencia_preguntas} texto="Sugerencia por sus respuestas" />
            )}

            {pares && (integrante.comentarios_recibidos.length > 0 || integrante.comentario_autoevaluacion) && (
                <details className="text-sm">
                    <summary className="cursor-pointer text-xs font-medium text-primary">Comentarios (solo los ves tú)</summary>
                    <ul className="mt-2 space-y-1 pl-4">
                        {integrante.comentario_autoevaluacion && (
                            <li className="list-disc">
                                <strong>Autoevaluación:</strong> {integrante.comentario_autoevaluacion}
                            </li>
                        )}
                        {integrante.comentarios_recibidos.map((c, i) => (
                            <li key={`${c.de}-${i}`} className="list-disc">
                                <strong>{c.de}</strong> ({c.puntaje}/5): {c.comentario}
                            </li>
                        ))}
                    </ul>
                </details>
            )}

            {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
            <div className="grid gap-3 sm:grid-cols-[8rem_1fr_auto] sm:items-end">
                <label className="text-sm font-medium">
                    Nota individual
                    <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        className={FORM_INPUT}
                        value={valor}
                        aria-label={`Nota individual de ${integrante.nombre_completo}`}
                        onChange={(e) => setValor(e.target.value)}
                    />
                </label>
                <label className="text-sm font-medium">
                    Observaciones
                    <input
                        className={FORM_INPUT}
                        maxLength={4000}
                        value={observaciones}
                        aria-label={`Observaciones para ${integrante.nombre_completo}`}
                        onChange={(e) => setObservaciones(e.target.value)}
                    />
                </label>
                <button type="button" className={FORM_PRIMARY} disabled={ocupado} onClick={guardar}>
                    Guardar
                </button>
            </div>
        </div>
    );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
    return (
        <div className="rounded-md bg-muted/50 px-2 py-1.5">
            <dt className="text-muted-foreground">{etiqueta}</dt>
            <dd className="text-sm font-semibold tabular-nums">{valor}</dd>
        </div>
    );
}
