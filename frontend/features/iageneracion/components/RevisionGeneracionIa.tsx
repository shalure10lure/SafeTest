'use client';

import FormulaRenderizada from '@/features/preguntas/components/FormulaRenderizada';
import TextoConFormulas from '@/features/preguntas/components/TextoConFormulas';
import TablaRecurso from '@/features/preguntas/components/TablaRecurso';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    AlertTriangle,
    CheckCircle2,
    Clock3,
    Loader2,
    RefreshCw,
    XCircle,
} from 'lucide-react';

import { Badge, Card, type Tono } from '@/components/ui/Card';
import LinkButton from '@/components/ui/LinkButton';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { ROUTES } from '@/constants/routes';
import { mensajeErrorGeneracionIa } from '@/features/iageneracion/errores';
import {
    ETIQUETAS_DIFICULTAD,
    DESCRIPCIONES_DIFICULTAD,
} from '@/features/iageneracion/etiquetas';
import VistaPreviaRespuesta from '@/features/preguntas/components/VistaPreviaRespuesta';
import { infoTipoPreguntaFormulario } from '@/features/preguntas/tipos';
import type { TipoRespuestaPregunta } from '@/features/preguntas/types';

import PropuestaIaEditor from './PropuestaIaEditor';
import { iageneracionService } from '../services/iageneracion.service';
import type {
    ActualizarPropuestaIaDto,
    EstadoPropuestaIa,
    GeneracionIaDetalle,
    PropuestaGeneracionIa,
} from '../types';

const ETIQUETAS_ESTADO: Record<EstadoPropuestaIa, string> = {
    pendiente: 'Pendiente',
    aceptada: 'Aceptada',
    descartada: 'Descartada',
};

const TONOS_ESTADO: Record<EstadoPropuestaIa, Tono> = {
    pendiente: 'amber',
    aceptada: 'emerald',
    descartada: 'slate',
};

const ICONOS_ESTADO = {
    pendiente: Clock3,
    aceptada: CheckCircle2,
    descartada: XCircle,
};

/**
 * Firma del resultado propuesto en una pregunta numérica. La verificación del
 * docente se guarda junto con esta firma: si edita el valor o la tolerancia,
 * la firma cambia y la casilla vuelve a pedirse (se verificó OTRO resultado).
 */
function firmaResultado(propuesta: PropuestaGeneracionIa): string {
    return propuesta.tipo_respuesta === 'numerica'
        ? `${propuesta.contenido.valor_correcto}|${propuesta.contenido.tolerancia ?? 0}`
        : '';
}

/**
 * Las preguntas numéricas aún no insertadas exigen que el docente verifique el
 * resultado, salvo que el backend ya lo haya comprobado con un cálculo
 * independiente (en ese caso basta con mostrar la insignia).
 */
function requiereVerificacion(propuesta: PropuestaGeneracionIa): boolean {
    const verificadaConCalculo =
        propuesta.contenido.verificacion?.estado === 'verificada' &&
        propuesta.contenido.verificacion.metodo === 'calculo';

    return (
        propuesta.tipo_respuesta === 'numerica' &&
        propuesta.pregunta_id === null &&
        propuesta.estado !== 'descartada' &&
        !verificadaConCalculo
    );
}

/** Insignia con el resultado de la verificación automática de la pregunta. */
function InsigniaVerificacion({ propuesta }: { propuesta: PropuestaGeneracionIa }) {
    const verificacion = propuesta.contenido.verificacion;

    if (!verificacion) {
        return null;
    }

    const verificada = verificacion.estado === 'verificada';
    const titulo = !verificada
        ? 'Sin verificar automáticamente: revisa la respuesta'
        : verificacion.metodo === 'calculo'
          ? 'Resultado verificado con un cálculo independiente'
          : 'Respuesta confirmada por una segunda revisión';

    return (
        <div
            className={
                verificada
                    ? 'rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100'
                    : 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100'
            }
        >
            <p className="font-semibold">{titulo}</p>
            {verificacion.detalle && <p className="mt-0.5">{verificacion.detalle}</p>}
            {verificacion.evidencia_en_material && (
                <p className="mt-0.5">La cita de apoyo se encontró en tus materiales.</p>
            )}
        </div>
    );
}

function RespuestaCorrecta({
    propuesta,
}: {
    propuesta: PropuestaGeneracionIa;
}) {
    const { tipo_respuesta: tipo, contenido } = propuesta;

    if (
        tipo === 'opcion_unica' ||
        tipo === 'opcion_multiple' ||
        tipo === 'verdadero_falso'
    ) {
        return (
            <ul className="mt-2 space-y-1 text-sm text-foreground">
                {contenido.opciones.map((opcion, indice) => ({ opcion, indice })).filter(({ opcion }) => opcion.es_correcta).map(({ opcion, indice }) => (
                    <li
                        key={`${indice}-${opcion.texto_opcion}`}
                        className="flex items-start gap-2"
                    >
                        <span className="w-5 shrink-0 font-semibold text-muted-foreground">
                            {tipo === 'verdadero_falso'
                                ? ''
                                : `${String.fromCharCode(65 + indice)}.`}
                        </span>
                        <span>{opcion.texto_opcion}</span>
                    </li>
                ))}
            </ul>
        );
    }

    if (tipo === 'numerica') {
        return (
            <p className="mt-2 text-sm text-foreground">
                Valor correcto: <strong>{contenido.valor_correcto}</strong>
                {' · '}Tolerancia: <strong>{contenido.tolerancia ?? 0}</strong>
            </p>
        );
    }

    return (
        <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">
            <TextoConFormulas
                texto={contenido.solucion_referencia || 'Sin solución de referencia.'}
            />
        </p>
    );
}

interface PropuestaCardProps {
    generacionId: number;
    propuesta: PropuestaGeneracionIa;
    guardando: boolean;
    bloqueado: boolean;
    editando: boolean;
    onEditar: () => void;
    onCancelarEdicion: () => void;
    onGuardar: (dto: ActualizarPropuestaIaDto) => void;
    onDescartar: () => void;
    onInsertar: () => void;
    /** El docente confirmó que el resultado numérico propuesto es correcto. */
    verificada: boolean;
    onVerificar: (marcada: boolean) => void;
}

function PropuestaCard({
    generacionId,
    propuesta,
    guardando,
    bloqueado,
    editando,
    onEditar,
    onCancelarEdicion,
    onGuardar,
    onDescartar,
    onInsertar,
    verificada,
    onVerificar,
}: PropuestaCardProps) {
    const faltaVerificar = requiereVerificacion(propuesta) && !verificada;
    const yaInsertada = propuesta.pregunta_id !== null;
    const IconoEstado = ICONOS_ESTADO[propuesta.estado];
    const contenido = propuesta.contenido;
    const tipo: TipoRespuestaPregunta = propuesta.tipo_respuesta;
    const opcionesVista =
        propuesta.tipo_respuesta === 'opcion_unica' ||
        propuesta.tipo_respuesta === 'opcion_multiple' ||
        propuesta.tipo_respuesta === 'verdadero_falso'
            ? propuesta.contenido.opciones.map(
                  (opcion) => opcion.texto_opcion,
              )
            : [];

    return (
        <Card className="space-y-4 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="text-xs font-medium text-muted-foreground">
                        Propuesta #{propuesta.propuesta_id}
                    </p>
                    <h3 className="mt-1 text-sm font-semibold text-foreground">
                        {infoTipoPreguntaFormulario(tipo).label}
                        <span
                            className="ml-2 font-normal text-muted-foreground"
                            title={
                                DESCRIPCIONES_DIFICULTAD[contenido.dificultad]
                            }
                        >
                            · {ETIQUETAS_DIFICULTAD[contenido.dificultad]} ·{' '}
                            Puntaje máximo del inciso:{' '}
                            {contenido.puntaje_max} pts
                            {contenido.requiere_procedimiento && ' · Pide foto del procedimiento'}
                        </span>
                    </h3>
                </div>
                <Badge tono={TONOS_ESTADO[propuesta.estado]}>
                    <span className="inline-flex items-center gap-1">
                        <IconoEstado className="size-3.5" aria-hidden="true" />
                        {yaInsertada ? 'En el banco' : ETIQUETAS_ESTADO[propuesta.estado]}
                    </span>
                </Badge>
            </div>

            {editando ? (
                <PropuestaIaEditor
                    key={propuesta.propuesta_id}
                    propuesta={propuesta}
                    guardando={guardando}
                    onGuardar={onGuardar}
                    onCancelar={onCancelarEdicion}
                />
            ) : (
                <>
                    <VistaPreviaRespuesta
                        tipo={tipo}
                        enunciado={contenido.enunciado}
                        opciones={opcionesVista}
                        compacto
                        recursos={
                            contenido.recursos && contenido.recursos.length > 0 ? (
                                <div className="my-3 space-y-3">
                                    {contenido.recursos.map((recurso, indice) =>
                                        recurso.tipo === 'formula' ? (
                                            <FormulaRenderizada key={indice} latex={recurso.contenido} />
                                        ) : (
                                            <TablaRecurso key={indice} tabla={recurso.contenido} />
                                        ),
                                    )}
                                </div>
                            ) : undefined
                        }
                    />
                    <InsigniaVerificacion propuesta={propuesta} />
                    <section className="rounded-lg bg-muted p-3">
                        <h4 className="text-xs font-semibold text-foreground">
                            Respuesta de referencia
                        </h4>
                        <RespuestaCorrecta propuesta={propuesta} />
                        {contenido.explicacion && (
                            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                                <strong>Explicación:</strong>{' '}
                                <TextoConFormulas texto={contenido.explicacion} />
                            </p>
                        )}
                    </section>
                </>
            )}

            {requiereVerificacion(propuesta) && !editando && propuesta.tipo_respuesta === 'numerica' && (
                <div
                    role="group"
                    aria-label="Verificación del resultado"
                    className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/40"
                >
                    <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                        Verifica el resultado antes de insertar
                    </p>
                    <p className="text-xs text-amber-900/90 dark:text-amber-100/90">
                        La IA puede equivocarse en los cálculos. Resuelve el ejercicio por tu cuenta
                        (o con una calculadora) y compáralo con el valor propuesto. Si es otro,
                        pulsa «Editar» y corrígelo.
                    </p>
                    <label className="flex min-h-11 cursor-pointer items-start gap-2 text-sm text-foreground">
                        <input
                            type="checkbox"
                            className="mt-1 size-4 shrink-0"
                            checked={verificada}
                            disabled={bloqueado}
                            onChange={(evento) => onVerificar(evento.target.checked)}
                        />
                        <span>
                            Verifiqué que el resultado{' '}
                            <strong>{propuesta.contenido.valor_correcto}</strong> es correcto
                        </span>
                    </label>
                </div>
            )}

            {propuesta.estado === 'aceptada' && (
                propuesta.pregunta_id === null ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3">
                        <p className="text-sm text-emerald-800 dark:text-emerald-100">
                            Aceptada, todavía no está en el banco.
                        </p>
                        <button
                            type="button"
                            onClick={onInsertar}
                            disabled={bloqueado || faltaVerificar}
                            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {guardando ? (
                                <Loader2
                                    className="size-4 animate-spin"
                                    aria-hidden="true"
                                />
                            ) : null}
                            {guardando ? 'Insertando...' : 'Insertar en el banco'}
                        </button>
                    </div>
                ) : (
                    <p className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-800 dark:text-emerald-100">
                        Esta pregunta ya está en el banco. ID de pregunta:{' '}
                        <strong>{propuesta.pregunta_id}</strong>.
                    </p>
                )
            )}
            {propuesta.estado === 'descartada' && (
                <p className="rounded-lg border border-border bg-muted p-3 text-sm text-muted-foreground">
                    Esta propuesta fue descartada y no se insertará en el
                    banco.
                </p>
            )}

            {!editando && propuesta.estado === 'pendiente' && (
                <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                    <button
                        type="button"
                        onClick={onEditar}
                        disabled={bloqueado}
                        className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
                    >
                        Editar
                    </button>
                    <button
                        type="button"
                        onClick={onDescartar}
                        disabled={bloqueado}
                        className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
                    >
                        {guardando ? 'Procesando...' : 'Descartar'}
                    </button>
                    <button
                        type="button"
                        onClick={onInsertar}
                        disabled={bloqueado || faltaVerificar}
                        title={faltaVerificar ? 'Marca la casilla de verificación del resultado' : undefined}
                        className="min-h-11 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                    >
                        {guardando ? 'Insertando...' : 'Aceptar e insertar'}
                    </button>
                </div>
            )}
            <span className="sr-only">
                Revisión de la generación #{generacionId}
            </span>
        </Card>
    );
}

export default function RevisionGeneracionIa({
    generacionId,
}: {
    generacionId: number;
}) {
    const [generacion, setGeneracion] = useState<GeneracionIaDetalle | null>(
        null,
    );
    const [cargando, setCargando] = useState(true);
    const [actualizando, setActualizando] = useState(false);
    const [error, setError] = useState('');
    const [aviso, setAviso] = useState('');
    const [accion, setAccion] = useState<{
        propuestaId: number | null;
        tipo: 'editar' | 'descartar' | 'insertar' | 'lote';
    } | null>(null);
    const [propuestaEditando, setPropuestaEditando] = useState<number | null>(
        null,
    );
    const [confirmacionPendiente, setConfirmacionPendiente] = useState<{
        propuesta: PropuestaGeneracionIa;
    } | null>(null);
    // Ref: impide dobles clics incluso antes del siguiente render de React.
    const operacionEnCurso = useRef(false);
    const [progreso, setProgreso] = useState({ procesadas: 0, total: 0 });
    const [requiereActualizar, setRequiereActualizar] = useState(false);
    // propuesta_id → firma del resultado numérico que el docente verificó.
    const [verificadas, setVerificadas] = useState<Record<number, string>>({});

    const bloqueado = accion !== null || actualizando || requiereActualizar;
    const propuestasDisponibles = (generacion?.propuestas ?? []).filter(
        (p) => p.pregunta_id === null &&
            (p.estado === 'pendiente' || p.estado === 'aceptada'),
    );
    const estaVerificada = (p: PropuestaGeneracionIa) =>
        !requiereVerificacion(p) || verificadas[p.propuesta_id] === firmaResultado(p);
    // Las numéricas sin verificar no entran al lote: quedan esperando al docente.
    const propuestasListas = propuestasDisponibles.filter(estaVerificada);
    const sinVerificar = propuestasDisponibles.length - propuestasListas.length;
    const descartadas = generacion?.propuestas.filter(
        (p) => p.estado === 'descartada',
    ).length ?? 0;
    const insertadas = generacion?.propuestas.filter(
        (p) => p.pregunta_id !== null,
    ).length ?? 0;

    const cargar = useCallback(
        async (inicial = false) => {
            if (inicial) setCargando(true);
            else setActualizando(true);
            setError('');

            try {
                const detalle =
                    await iageneracionService.obtener(generacionId);
                setGeneracion(detalle);
                setRequiereActualizar(false);
                return true;
            } catch (errorCarga) {
                setError(
                    mensajeErrorGeneracionIa(
                        errorCarga,
                        'No se pudo cargar la generación.',
                    ),
                );
                setRequiereActualizar(true);
                return false;
            } finally {
                setCargando(false);
                setActualizando(false);
            }
        },
        [generacionId],
    );

    useEffect(() => {
        let vigente = true;

        iageneracionService
            .obtener(generacionId)
            .then((detalle) => {
                if (!vigente) return;
                setGeneracion(detalle);
                setRequiereActualizar(false);
                setError('');
            })
            .catch((errorCarga: unknown) => {
                if (!vigente) return;
                setError(
                    mensajeErrorGeneracionIa(
                        errorCarga,
                        'No se pudo cargar la generación.',
                    ),
                );
            })
            .finally(() => {
                if (vigente) setCargando(false);
            });

        return () => {
            vigente = false;
        };
    }, [generacionId]);

    async function guardar(
        propuestaId: number,
        dto: ActualizarPropuestaIaDto,
    ) {
        if (operacionEnCurso.current || actualizando || requiereActualizar) return;
        operacionEnCurso.current = true;
        setAccion({ propuestaId, tipo: 'editar' });
        setError('');
        setAviso('');

        try {
            await iageneracionService.actualizarPropuesta(
                generacionId,
                propuestaId,
                dto,
            );
            setPropuestaEditando(null);
            setAviso('Cambios guardados en la propuesta.');
            await cargar();
        } catch (errorAccion) {
            setError(
                mensajeErrorGeneracionIa(
                    errorAccion,
                    'No se pudo guardar la edición de la propuesta.',
                ),
            );
        } finally {
            operacionEnCurso.current = false;
            setAccion(null);
        }
    }

    async function descartar(propuesta: PropuestaGeneracionIa) {
        if (operacionEnCurso.current || actualizando || requiereActualizar ||
            propuesta.estado !== 'pendiente') return;

        operacionEnCurso.current = true;
        setAccion({ propuestaId: propuesta.propuesta_id, tipo: 'descartar' });
        setError('');
        setAviso('');

        try {
            await iageneracionService.descartarPropuesta(
                generacionId, propuesta.propuesta_id,
            );
            actualizarEstadoLocal(propuesta.propuesta_id, 'descartada', null);
            setAviso('Propuesta descartada sin modificar el banco.');
            await cargar();
        } catch (errorAccion) {
            const sincronizada = await cargar();
            setError(mensajeErrorGeneracionIa(
                errorAccion, 'No se pudo descartar la propuesta.',
            ) + (sincronizada ? '' : ' Actualiza la generación antes de continuar.'));
        } finally {
            operacionEnCurso.current = false;
            setAccion(null);
        }
    }

    function actualizarEstadoLocal(
        propuestaId: number,
        estado: EstadoPropuestaIa,
        preguntaId: number | null,
    ) {
        setGeneracion((actual) => actual ? {
            ...actual,
            propuestas: actual.propuestas.map((item) =>
                item.propuesta_id === propuestaId
                    ? { ...item, estado, pregunta_id: preguntaId }
                    : item,
            ),
        } : actual);
    }

    // El mismo flujo sirve para una tarjeta y para el botón masivo.
    async function aceptarEInsertar(
        propuestas: PropuestaGeneracionIa[],
        masiva: boolean,
    ) {
        if (operacionEnCurso.current || actualizando || requiereActualizar ||
            propuestaEditando !== null) return;

        const disponibles = propuestas.filter((p) => p.pregunta_id === null &&
            (p.estado === 'pendiente' || p.estado === 'aceptada') && estaVerificada(p));
        if (disponibles.length === 0) return;

        operacionEnCurso.current = true;
        setAccion({
            propuestaId: masiva ? null : disponibles[0].propuesta_id,
            tipo: masiva ? 'lote' : 'insertar',
        });
        setProgreso({ procesadas: 0, total: disponibles.length });
        setError('');
        setAviso('');
        let guardadas = 0;
        let ultimoId: number | null = null;
        const fallidas: number[] = [];
        let errorIndividual = '';

        try {
            // Secuencial: una propuesta debe aceptarse antes de insertarse.
            for (const [indice, propuesta] of disponibles.entries()) {
                let etapa: 'aceptar' | 'insertar' = 'aceptar';
                try {
                    if (propuesta.estado === 'pendiente') {
                        await iageneracionService.aceptarPropuesta(
                            generacionId, propuesta.propuesta_id,
                        );
                        actualizarEstadoLocal(propuesta.propuesta_id, 'aceptada', null);
                    }
                    etapa = 'insertar';
                    const resultado = await iageneracionService.insertarPropuesta(
                        generacionId, propuesta.propuesta_id,
                    );
                    actualizarEstadoLocal(
                        propuesta.propuesta_id, 'aceptada', resultado.pregunta_id,
                    );
                    guardadas++;
                    ultimoId = resultado.pregunta_id;
                } catch (errorAccion) {
                    fallidas.push(propuesta.propuesta_id);
                    errorIndividual = mensajeErrorGeneracionIa(
                        errorAccion,
                        etapa === 'aceptar'
                            ? 'No se pudo aceptar la propuesta.'
                            : 'No se pudo insertar la propuesta en el banco.',
                    );
                } finally {
                    setProgreso({ procesadas: indice + 1, total: disponibles.length });
                }
            }

            // Una única recarga al finalizar, incluso si alguna petición falla.
            const sincronizada = await cargar();
            if (guardadas > 0) {
                setAviso(masiva
                    ? `${guardadas} de ${disponibles.length} preguntas confirmadas en el banco.`
                    : `Pregunta insertada en el banco con ID ${ultimoId}.`);
            }
            if (fallidas.length > 0) {
                const mensaje = masiva
                    ? `No se pudo confirmar ${fallidas.length} de ${disponibles.length} preguntas (propuestas: ${fallidas.map((id) => `#${id}`).join(', ')}). ${errorIndividual}`
                    : errorIndividual;
                setError(mensaje + (sincronizada
                    ? ' Puedes reintentar las que sigan disponibles.'
                    : ' Actualiza la generación antes de continuar.'));
            }
        } finally {
            operacionEnCurso.current = false;
            setAccion(null);
        }
    }

    if (cargando) {
        return (
            <div
                role="status"
                className="flex items-center gap-2 rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground"
            >
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Cargando generación y propuestas...
            </div>
        );
    }

    if (!generacion) {
        return (
            <section
                role="alert"
                className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-5 text-sm text-red-700 dark:text-red-300"
            >
                <div className="flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 size-5 shrink-0" />
                    <div className="flex-1">
                        <p>{error || 'No se encontró la generación.'}</p>
                        <button
                            type="button"
                            onClick={() => void cargar(true)}
                            className="mt-3 font-medium underline"
                        >
                            Reintentar
                        </button>
                    </div>
                </div>
            </section>
        );
    }

    return (
        <main className="mx-auto w-full min-w-0 max-w-5xl space-y-5 p-3 sm:p-6">
            <Card className="space-y-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                        <p className="text-xs font-medium text-primary">
                            Revisión de propuestas IA
                        </p>
                        <h1 className="mt-1 text-xl font-semibold text-foreground">
                            Generación #{generacion.generacion_id}
                        </h1>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {generacion.materia ?? 'Materia no disponible'}
                            {generacion.tema
                                ? ` · ${generacion.tema}`
                                : ''}
                            {generacion.tipo_respuesta
                                ? ` · ${infoTipoPreguntaFormulario(generacion.tipo_respuesta).label}`
                                : ''}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => void cargar()}
                        disabled={actualizando || accion !== null || propuestaEditando !== null}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-60"
                    >
                        <RefreshCw
                            className={`size-4 ${actualizando ? 'animate-spin' : ''}`}
                            aria-hidden="true"
                        />
                        Actualizar
                    </button>
                </div>

                <dl className="grid gap-3 border-t border-border pt-4 sm:grid-cols-3">
                    <div>
                        <dt className="text-xs text-muted-foreground">Estado</dt>
                        <dd className="mt-1 text-sm font-medium text-foreground">
                            {generacion.estado}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs text-muted-foreground">
                            Propuestas generadas
                        </dt>
                        <dd className="mt-1 text-sm font-medium text-foreground">
                            {generacion.cantidad_generada ?? 0}
                        </dd>
                    </div>
                    <div>
                        <dt className="text-xs text-muted-foreground">Dificultad</dt>
                        <dd className="mt-1 text-sm font-medium text-foreground">
                            {generacion.dificultad
                                ? ETIQUETAS_DIFICULTAD[
                                      generacion.dificultad
                                  ]
                                : 'No disponible'}
                        </dd>
                    </div>
                </dl>

                <section aria-labelledby="materiales-titulo">
                    <h2
                        id="materiales-titulo"
                        className="text-xs font-semibold text-foreground"
                    >
                        Materiales utilizados
                    </h2>
                    {generacion.materiales.length === 0 ? (
                        <p className="mt-1 text-sm text-muted-foreground">
                            Esta generación no utilizó materiales.
                        </p>
                    ) : (
                        <ul className="mt-2 flex flex-wrap gap-2">
                            {generacion.materiales.map((material) => (
                                <li
                                    key={material.material_id}
                                    className="rounded-full bg-muted px-3 py-1 text-xs text-foreground"
                                >
                                    {material.titulo}
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </Card>

            <div className="sticky top-0 z-10 space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h2 className="text-sm font-semibold text-foreground">Guardar propuestas</h2>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Revisa y descarta las que no quieras guardar. Las demás se pueden añadir al banco en un solo paso.
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => void aceptarEInsertar(propuestasListas, true)}
                        disabled={bloqueado || propuestaEditando !== null || propuestasListas.length === 0}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {accion?.tipo === 'lote' ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="size-4" aria-hidden="true" />}
                        {accion?.tipo === 'lote'
                            ? `Procesando ${progreso.procesadas} de ${progreso.total}...`
                            : `Aceptar e insertar ${propuestasListas.length} ${propuestasListas.length === 1 ? 'pregunta' : 'preguntas'}`}
                    </button>
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-live="polite">
                    <span><strong className="text-foreground">{propuestasDisponibles.length}</strong> por insertar</span>
                    {sinVerificar > 0 && (
                        <span className="font-medium text-amber-700 dark:text-amber-300">
                            {sinVerificar} {sinVerificar === 1 ? 'numérica espera' : 'numéricas esperan'} tu verificación del resultado
                        </span>
                    )}
                    <span><strong className="text-emerald-700 dark:text-emerald-300">{insertadas}</strong> en el banco</span>
                    <span><strong className="text-foreground">{descartadas}</strong> descartadas</span>
                </div>
                {propuestaEditando !== null && <p className="text-xs text-muted-foreground">Guarda o cancela la edición antes de insertar preguntas.</p>}
                {requiereActualizar && <button type="button" disabled={actualizando || accion !== null} onClick={() => void cargar()} className="text-sm font-medium text-primary underline disabled:opacity-60">Actualizar propuestas antes de continuar</button>}
                {error && <p role="alert" className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
                {aviso && <p role="status" className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-3 text-sm text-emerald-800 dark:text-emerald-100">{aviso}</p>}
            </div>

            <section aria-labelledby="propuestas-titulo" className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                    <h2
                        id="propuestas-titulo"
                        className="text-base font-semibold text-foreground"
                    >
                        Propuestas
                    </h2>
                    <span className="text-xs text-muted-foreground">
                        {generacion.propuestas.length} en total
                    </span>
                </div>

                {generacion.propuestas.length === 0 ? (
                    <Card className="p-5 text-sm text-muted-foreground">
                        No hay propuestas para revisar. El estado de la
                        generación es {generacion.estado}.
                    </Card>
                ) : (
                    generacion.propuestas.map((propuesta) => (
                        <PropuestaCard
                            key={propuesta.propuesta_id}
                            generacionId={generacion.generacion_id}
                            propuesta={propuesta}
                            guardando={
                                accion?.propuestaId === propuesta.propuesta_id
                            }
                            bloqueado={bloqueado || propuestaEditando !== null}
                            editando={
                                propuestaEditando === propuesta.propuesta_id
                            }
                            onEditar={() =>
                                setPropuestaEditando(propuesta.propuesta_id)
                            }
                            onCancelarEdicion={() =>
                                setPropuestaEditando(null)
                            }
                            onGuardar={(dto) =>
                                void guardar(propuesta.propuesta_id, dto)
                            }
                            onDescartar={() => setConfirmacionPendiente({ propuesta })}
                            onInsertar={() => void aceptarEInsertar([propuesta], false)}
                            verificada={estaVerificada(propuesta)}
                            onVerificar={(marcada) =>
                                setVerificadas((previas) => {
                                    const siguientes = { ...previas };
                                    if (marcada) siguientes[propuesta.propuesta_id] = firmaResultado(propuesta);
                                    else delete siguientes[propuesta.propuesta_id];
                                    return siguientes;
                                })
                            }
                        />
                    ))
                )}
            </section>

            <div className="flex justify-end">
                <LinkButton href={ROUTES.docente.preguntas} variante="secundaria">
                    Volver al banco de preguntas
                </LinkButton>
            </div>
            <ConfirmDialog
                abierto={confirmacionPendiente !== null}
                titulo="¿Descartar esta propuesta?"
                textoConfirmar="Descartar propuesta"
                textoCancelar="Cancelar"
                varianteConfirmar="destructiva"
                procesando={accion !== null}
                onCancelar={() => setConfirmacionPendiente(null)}
                onConfirmar={async () => {
                    const pendiente = confirmacionPendiente;
                    if (!pendiente) return;
                    await descartar(pendiente.propuesta);
                    setConfirmacionPendiente(null);
                }}
            >
                <p>¿Quieres descartar esta propuesta? No se creará ni modificará ninguna pregunta del banco.</p>
            </ConfirmDialog>
        </main>
    );
}







