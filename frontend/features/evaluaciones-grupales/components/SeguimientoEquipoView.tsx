'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, RotateCcw, Sparkles } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import BotonVolver from '@/components/ui/BotonVolver';
import { Badge, Card, CardHeader, type Tono } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

import { fechaHora, nota, tamano } from '../formato';
import HistorialActividad from './HistorialActividad';
import ModalAviso from './ModalAviso';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { EstadoEvidencia, IntegranteSeguimiento, SeguimientoEquipo } from '../types';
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
    const [confirmarReapertura, setConfirmarReapertura] = useState(false);
    const [reabrirIndividual, setReabrirIndividual] = useState<{ id: number; nombre: string } | null>(null);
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

    if (error && !datos) {
        return (
            <Alerta tono="error" titulo="No se pudo cargar el seguimiento">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{error}</span>
                    <button type="button" className={FORM_SECONDARY} onClick={() => void recargar()}>
                        Reintentar
                    </button>
                </div>
            </Alerta>
        );
    }
    if (!datos) return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando equipo…</p>;

    const { evaluacion, calificacion, entrega } = datos;
    const usaDocumento = evaluacion.modalidad !== 'preguntas';
    const usaPreguntas = evaluacion.modalidad !== 'documento';
    const ia = calificacion.ia;
    const textoEstadoIa =
        ia.estado === 'procesando'
            ? 'Revisando…'
            : ia.estado === 'error'
              ? 'Con error'
              : ia.estado === 'lista'
                ? ia.resuelta
                    ? 'Resuelta'
                    : 'Pendiente de revisar'
                : 'No solicitada';
    const tonoEstadoIa: Tono =
        ia.estado === 'lista' ? (ia.resuelta ? 'emerald' : 'amber') : ia.estado === 'procesando' ? 'blue' : ia.estado === 'error' ? 'amber' : 'slate';
    const volver = ROUTES.docente.evaluacionGrupalSeccion(evaluacionId, 'resultados');

    const respuestas = datos.preguntas.flatMap((p) => p.respuestas);
    const respuestasCalificadas = respuestas.filter((r) => r.puntaje !== null).length;
    const conNotaIndividual = datos.integrantes.filter((i) => i.nota_individual !== null).length;
    const propuestaPendiente = ia.estado === 'lista' && !ia.resuelta;

    const solicitar = async () => {
        const nuevo = await ejecutar(
            () => servicio.solicitarIa(evaluacionId, equipoId),
            'No se pudo solicitar la corrección con IA',
        );
        if (nuevo) setDatos(nuevo);
    };

    return (
        <div className="space-y-5">
            <BotonVolver href={volver}>Volver a Resultados</BotonVolver>

            <header>
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{datos.equipo.nombre}</h1>
                <p className="text-sm text-muted-foreground">{evaluacion.titulo}</p>
            </header>

            {/* ----------------- Estado de la entrega final ----------------- */}
            {datos.equipo.entregado_en ? (
                <Alerta tono="exito" titulo="El equipo hizo la entrega final">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <span>
                            Entregado el {fechaHora(datos.equipo.entregado_en)}
                            {datos.equipo.entregado_por ? ` por ${datos.equipo.entregado_por}` : ''}. Su trabajo está bloqueado.
                        </span>
                        <button
                            type="button"
                            className={FORM_SECONDARY}
                            disabled={ocupado || evaluacion.calificaciones_publicadas_en !== null}
                            title={evaluacion.calificaciones_publicadas_en ? 'Oculta las notas antes de reabrir' : undefined}
                            onClick={() => setConfirmarReapertura(true)}
                        >
                            <RotateCcw className="size-4" aria-hidden="true" /> Reabrir para edición
                        </button>
                    </div>
                </Alerta>
            ) : (
                <Alerta tono="info" titulo="El equipo todavía no hizo la entrega final">
                    Puede seguir editando su trabajo. La corrección con IA estará disponible cuando entregue o cuando cierre la fecha límite.
                </Alerta>
            )}

            {/* ----------------- Resumen ----------------- */}
            <Card className="p-4">
                <h2 className="sr-only">Resumen del equipo</h2>
                <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4 lg:grid-cols-5">
                    {usaDocumento && (
                        <Dato
                            etiqueta="Documento"
                            valor={entrega ? `Entregado (v${entrega.version})` : 'Sin entregar'}
                            tono={entrega ? 'emerald' : 'amber'}
                        />
                    )}
                    {usaDocumento && (
                        <Dato etiqueta="Propuesta de IA" valor={textoEstadoIa} tono={tonoEstadoIa} />
                    )}
                    <Dato
                        etiqueta="Nota del equipo"
                        valor={nota(calificacion.nota_grupal)}
                        tono={calificacion.nota_grupal === null ? 'slate' : 'violet'}
                    />
                    {usaPreguntas && (
                        <Dato etiqueta="Respuestas calificadas" valor={`${respuestasCalificadas}/${respuestas.length}`} />
                    )}
                    {evaluacion.modalidad !== 'documento' && (
                        <>
                            <Dato
                                etiqueta="Partes individuales entregadas"
                                valor={`${datos.integrantes.filter((i) => i.entrega_individual !== null).length}/${datos.integrantes.length}`}
                            />
                            <Dato etiqueta="Notas individuales" valor={`${conNotaIndividual}/${datos.integrantes.length}`} />
                        </>
                    )}
                </dl>
            </Card>

            {/* ----------------- Documento + IA ----------------- */}
            {usaDocumento && (
                <Card className="space-y-4 p-5">
                    <CardHeader titulo="Documento del equipo" />
                    {entrega ? (
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
                            <div className="min-w-0 text-sm">
                                <p className="truncate font-medium">{entrega.nombre_archivo}</p>
                                <p className="text-xs text-muted-foreground">
                                    {tamano(entrega.tamano_bytes)} · {fechaHora(entrega.entregado_en)}
                                    {entrega.entregado_por ? ` · ${entrega.entregado_por}` : ''}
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
                            Probablemente es un PDF escaneado. Corrígelo manualmente.
                        </Alerta>
                    )}

                    {entrega?.tiene_texto && (
                        <div className="space-y-3 border-t border-border pt-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="flex items-center gap-2 text-sm font-semibold">
                                    <Sparkles className="size-4 text-primary" aria-hidden="true" /> Propuesta de la IA
                                    {ia.estado === 'lista' && ia.resuelta && (
                                        <Badge tono="emerald">
                                            {calificacion.nota_origen === 'ia' ? 'Aceptada' : 'Usada (nota editada)'}
                                        </Badge>
                                    )}
                                </h3>
                                {ia.estado !== 'procesando' && (
                                    <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => void solicitar()}>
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
                                        <Alerta tono="aviso" titulo="La entrega o la configuración cambió después de esta revisión">
                                            Pide una nueva revisión: la propuesta ya no corresponde a las instrucciones, rúbrica, guía o documento actuales.
                                        </Alerta>
                                    )}
                                    <p className="text-sm">
                                        Nota propuesta: <strong className="text-2xl tabular-nums">{nota(ia.puntaje)}</strong>
                                        <span className="text-muted-foreground"> / 100</span>
                                        {ia.confianza !== null && (
                                            <span className="ml-3 text-xs text-muted-foreground">confianza {Math.round(ia.confianza * 100)}%</span>
                                        )}
                                    </p>
                                    {ia.valoracion && <p className="text-sm font-medium">{ia.valoracion}</p>}
                                    {ia.detalle && <CriteriosIa detalle={ia.detalle} />}
                                    {ia.errores.length > 0 && (
                                        <ul className="list-disc space-y-0.5 pl-5 text-sm">
                                            {ia.errores.slice(0, 3).map((e, i) => (
                                                <li key={`${e.tipo}-${i}`}>{e.descripcion}</li>
                                            ))}
                                        </ul>
                                    )}
                                    {(ia.explicacion || ia.errores.length > 3) && (
                                        <details className="text-sm">
                                            <summary className="cursor-pointer text-xs font-medium text-primary">Ver análisis completo</summary>
                                            {ia.explicacion && <p className="mt-2 whitespace-pre-line">{ia.explicacion}</p>}
                                            {ia.errores.length > 3 && (
                                                <ul className="mt-2 list-disc space-y-0.5 pl-5">
                                                    {ia.errores.slice(3).map((e, i) => (
                                                        <li key={`${e.tipo}-r-${i}`}>{e.descripcion}</li>
                                                    ))}
                                                </ul>
                                            )}
                                        </details>
                                    )}

                                    {propuestaPendiente && !ia.desactualizada && (
                                        <div className="space-y-2 border-t border-border pt-3">
                                            <p className="text-xs text-muted-foreground">
                                                Es solo una propuesta: no cuenta como nota hasta que la aceptes. Al aceptar se usa como nota del equipo y se
                                                copian las observaciones (puedes editarlas después).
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
                                                    Descartar
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                    {ia.resuelta && (
                                        <p className="border-t border-border pt-3 text-xs text-muted-foreground">
                                            Ya usaste esta propuesta. Para cambiar la nota edítala abajo, o pide una nueva revisión (la nota actual
                                            no cambia hasta que aceptes la nueva).
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </Card>
            )}

            {/* ----------------- Nota del equipo ----------------- */}
            <NotaEquipo
                datos={datos}
                ocupado={ocupado}
                onGuardar={async (valor, observaciones) => {
                    // El éxito se comunica solo después de que el servidor responde bien.
                    const nuevo = await ejecutar(
                        () => servicio.calificarEquipo(evaluacionId, equipoId, valor, observaciones),
                        'No se pudo guardar la nota del equipo',
                    );
                    if (nuevo) setDatos(nuevo);
                    return nuevo !== null;
                }}
            />

            {/* ----------------- Preguntas ----------------- */}
            {usaPreguntas && (
                <Card className="space-y-3 p-5">
                    <CardHeader
                        titulo="Respuestas a las preguntas"
                        descripcion="Cada pregunta indica si respondió el equipo o cada integrante."
                    />
                    {datos.sugerencia_preguntas_equipo && (
                        <SugerenciaTexto s={datos.sugerencia_preguntas_equipo} texto="Sugerencia para la nota del equipo" />
                    )}
                    {datos.preguntas.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
                            Esta evaluación todavía no tiene preguntas.
                        </p>
                    ) : datos.preguntas.map((pregunta, indice) => {
                        const calificadas = pregunta.respuestas.filter((r) => r.puntaje !== null).length;
                        return (
                            <details key={pregunta.id} className="rounded-lg border border-border">
                                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-3 text-sm font-medium">
                                    <span className="min-w-0 flex-1">
                                        {indice + 1}. {pregunta.enunciado}
                                    </span>
                                    <Badge tono={pregunta.modo_respuesta === 'colaborativa' ? 'blue' : 'violet'}>
                                        {pregunta.modo_respuesta === 'colaborativa' ? 'Del equipo' : 'Individual'}
                                    </Badge>
                                    <Badge tono={pregunta.respuestas.length > 0 && calificadas === pregunta.respuestas.length ? 'emerald' : 'slate'}>
                                        {pregunta.respuestas.length === 0 ? 'Sin respuesta' : `${calificadas}/${pregunta.respuestas.length} calificadas`}
                                    </Badge>
                                </summary>
                                <div className="space-y-3 border-t border-border p-3">
                                    {pregunta.respuestas.length === 0 && <p className="text-sm text-muted-foreground">Sin respuesta todavía.</p>}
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
                            </details>
                        );
                    })}
                </Card>
            )}

            {/* ----------------- Integrantes ----------------- */}
            {evaluacion.modalidad !== 'documento' && (
                <Card className="space-y-4 p-5">
                    <CardHeader
                        titulo="Nota individual de cada integrante"
                        descripcion="La decides tú. La IA solo propone a partir de las respuestas propias de cada estudiante."
                    />
                    {datos.integrantes.map((integrante) => (
                        <FilaIntegrante
                            key={`${integrante.estudiante_id}-${integrante.nota_individual}-${integrante.observaciones_individual}`}
                            integrante={integrante}
                            pares={evaluacion.evaluacion_pares}
                            ocupado={ocupado}
                            onReabrir={() => setReabrirIndividual({ id: integrante.estudiante_id, nombre: integrante.nombre_completo })}
                            onProponer={async () => {
                                const nuevo = await ejecutar(
                                    () => servicio.proponerIndividual(evaluacionId, integrante.estudiante_id),
                                    'No se pudo obtener la propuesta de la IA',
                                    'Propuesta lista: revísala antes de guardar.',
                                );
                                if (nuevo) setDatos(nuevo);
                            }}
                            onDescartar={async () => {
                                const nuevo = await ejecutar(
                                    () => servicio.descartarIndividual(evaluacionId, integrante.estudiante_id),
                                    'No se pudo descartar la propuesta',
                                    'Propuesta descartada. La nota oficial no cambió.',
                                );
                                if (nuevo) setDatos(nuevo);
                            }}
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
            )}

            {/* ----------------- Tareas y actividad (plegadas) ----------------- */}
            <Card className="space-y-3 p-5">
                <details>
                    <summary className="cursor-pointer text-sm font-semibold">Tareas del equipo ({datos.tareas.length})</summary>
                    {datos.tareas.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No registraron tareas.</p>}
                    <ul className="mt-2 divide-y divide-border">
                        {datos.tareas.map((t) => (
                            <li key={t.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                                <span className="min-w-0">
                                    <span className="break-words">{t.titulo}</span>
                                    <span className="block text-xs text-muted-foreground">{t.asignada_a ?? 'Sin responsable'}</span>
                                    {t.descripcion && (
                                        <details className="mt-1">
                                            <summary className="cursor-pointer text-xs font-medium text-primary">Ver descripción</summary>
                                            <span className="mt-1 block whitespace-pre-wrap break-words text-xs text-muted-foreground">{t.descripcion}</span>
                                        </details>
                                    )}
                                </span>
                                <Badge tono={t.estado === 'completada' ? 'emerald' : t.estado === 'en_proceso' ? 'blue' : 'slate'}>
                                    {ETIQUETA_TAREA[t.estado]}
                                </Badge>
                            </li>
                        ))}
                    </ul>
                </details>
                <HistorialActividad actividad={datos.actividad} error={error} onReintentar={() => void recargar()} />
            </Card>

            <ConfirmDialog
                abierto={reabrirIndividual !== null}
                titulo="¿Reabrir la parte individual?"
                textoConfirmar="Reabrir"
                procesando={ocupado}
                onConfirmar={async () => {
                    const objetivo = reabrirIndividual;
                    setReabrirIndividual(null);
                    if (!objetivo) return;
                    const nuevo = await ejecutar(
                        () => servicio.reabrirIndividual(evaluacionId, objetivo.id),
                        'No se pudo reabrir la parte individual',
                        `${objetivo.nombre} puede editar de nuevo sus respuestas y valoraciones.`,
                    );
                    if (nuevo) setDatos(nuevo);
                }}
                onCancelar={() => setReabrirIndividual(null)}
            >
                {reabrirIndividual?.nombre} podrá modificar sus respuestas individuales y su valoración del equipo, y tendrá que volver a entregar. Solo es
                posible mientras la fecha límite no haya pasado y las notas no estén publicadas.
            </ConfirmDialog>

            <ConfirmDialog
                abierto={confirmarReapertura}
                titulo="¿Reabrir la entrega del equipo?"
                textoConfirmar="Reabrir"
                procesando={ocupado}
                onConfirmar={async () => {
                    setConfirmarReapertura(false);
                    const nuevo = await ejecutar(
                        () => servicio.reabrirEntrega(evaluacionId, equipoId),
                        'No se pudo reabrir la entrega',
                        'Entrega reabierta: el equipo puede editar de nuevo.',
                    );
                    if (nuevo) setDatos(nuevo);
                }}
                onCancelar={() => setConfirmarReapertura(false)}
            >
                El equipo podrá modificar tareas, respuestas y documento, y tendrá que volver a entregar. Solo es posible mientras la fecha
                límite no haya pasado y las notas no estén publicadas.
            </ConfirmDialog>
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
    onGuardar: (nota: number, observaciones: string) => Promise<boolean>;
}) {
    const { calificacion, evaluacion } = datos;
    // Último valor oficial guardado (lo que devuelve el servidor); lo escrito se compara contra esto.
    const guardadoValor = calificacion.nota_grupal === null ? '' : String(calificacion.nota_grupal);
    const guardadoObs = calificacion.observaciones ?? '';
    const [valor, setValor] = useState(guardadoValor);
    const [observaciones, setObservaciones] = useState(guardadoObs);
    const [error, setError] = useState('');
    const [exito, setExito] = useState(false);
    const guardando = useRef(false);
    const origen = { manual: 'puesta por ti', ia: 'aceptada de la IA', ia_editada: 'propuesta de la IA, editada por ti' } as const;

    // Si el servidor trae otra nota (aceptar propuesta, recarga), el formulario se alinea con ella.
    const [base, setBase] = useState(`${guardadoValor}|${guardadoObs}`);
    if (base !== `${guardadoValor}|${guardadoObs}`) {
        setBase(`${guardadoValor}|${guardadoObs}`);
        setValor(guardadoValor);
        setObservaciones(guardadoObs);
    }

    const calificada = calificacion.nota_grupal !== null;
    const hayCambios = valor.trim() !== guardadoValor || observaciones.trim() !== guardadoObs.trim();
    const bloqueado = ocupado || (calificada && !hayCambios);

    const guardar = async () => {
        if (guardando.current) return;
        const numero = Number(valor);
        if (valor.trim() === '' || !Number.isFinite(numero) || numero < 0 || numero > 100) {
            return setError('Escribe una nota entre 0 y 100.');
        }
        setError('');
        guardando.current = true;
        try {
            if (await onGuardar(numero, observaciones)) setExito(true);
        } finally {
            guardando.current = false;
        }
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
                <p className="text-xs text-muted-foreground" aria-live="polite">
                    {calificada ? (
                        <>
                            <Badge tono={hayCambios ? 'amber' : 'emerald'}>{hayCambios ? 'Cambios sin guardar' : 'Guardada'}</Badge>{' '}
                            {calificacion.nota_origen ? `Nota oficial ${origen[calificacion.nota_origen]}` : 'Nota oficial'}
                            {calificacion.calificada_en ? ` · ${fechaHora(calificacion.calificada_en)}` : ''}.
                        </>
                    ) : (
                        'Aún sin calificar.'
                    )}
                </p>
                <button type="button" className={FORM_PRIMARY} disabled={bloqueado} onClick={() => void guardar()}>
                    {ocupado ? 'Guardando…' : 'Guardar nota del equipo'}
                </button>
            </div>
            <ModalAviso abierto={exito} titulo="Nota guardada correctamente" onCerrar={() => setExito(false)}>
                La nota oficial del equipo quedó registrada. La propuesta de la IA no se modificó.
            </ModalAviso>
        </Card>
    );
}

const ETIQUETA_EVIDENCIA: Record<EstadoEvidencia, { texto: string; tono: Tono }> = {
    encontrada: { texto: 'Evidencia encontrada', tono: 'emerald' },
    ausente: { texto: 'Evidencia ausente', tono: 'amber' },
    no_verificable: { texto: 'No verificable', tono: 'slate' },
};

/** Desglose por criterio de la propuesta de la IA: cada puntaje con su evidencia. */
function CriteriosIa({ detalle }: { detalle: NonNullable<SeguimientoEquipo['calificacion']['ia']['detalle']> }) {
    return (
        <div className="space-y-2">
            {detalle.criterios.length > 0 && (
                <details open className="text-sm">
                    <summary className="cursor-pointer text-xs font-medium text-primary">Puntaje por criterio y evidencias</summary>
                    <ul className="mt-2 space-y-2">
                        {detalle.criterios.map((c, i) => (
                            <li key={`${c.nombre}-${i}`} className="rounded-lg border border-border bg-card p-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="font-medium">{c.nombre}</span>
                                    <span className="flex items-center gap-2">
                                        <span className="tabular-nums">
                                            {c.puntos === null ? `sin puntaje (máx. ${c.maximo})` : `${c.puntos}/${c.maximo}`}
                                        </span>
                                        <Badge tono={ETIQUETA_EVIDENCIA[c.estado].tono}>{ETIQUETA_EVIDENCIA[c.estado].texto}</Badge>
                                    </span>
                                </div>
                                {c.justificacion && <p className="mt-1 text-xs text-muted-foreground">{c.justificacion}</p>}
                                {c.cita && <p className="mt-1 break-words border-l-2 border-border pl-2 text-xs italic">«{c.cita}»</p>}
                            </li>
                        ))}
                    </ul>
                </details>
            )}
            {detalle.advertencias.length > 0 && (
                <Alerta tono="aviso" titulo="A tener en cuenta">
                    <ul className="list-disc space-y-0.5 pl-4">
                        {detalle.advertencias.map((a, i) => (
                            <li key={i}>{a}</li>
                        ))}
                    </ul>
                </Alerta>
            )}
        </div>
    );
}

/* ------------------------------------------------------------------ */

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

/**
 * Sugerencia numérica SIN IA, solo con evidencias que ya existen:
 *  - el % obtenido en sus respuestas individuales (si las hubo),
 *  - la valoración de sus compañeros (1 a 5, llevada a 100 multiplicando por 20).
 * Es una referencia: el docente decide.
 */
function sugerirNotaIndividual(i: IntegranteSeguimiento, pares: boolean): { valor: number; base: string } | null {
    const partes: { valor: number; base: string }[] = [];
    if (i.sugerencia_preguntas?.porcentaje !== null && i.sugerencia_preguntas?.porcentaje !== undefined) {
        partes.push({ valor: i.sugerencia_preguntas.porcentaje, base: 'sus respuestas' });
    }
    if (pares && i.valoracion_companeros !== null) {
        partes.push({ valor: i.valoracion_companeros * 20, base: 'la valoración de sus compañeros' });
    }
    if (partes.length === 0) return null;
    const promedio = partes.reduce((suma, p) => suma + p.valor, 0) / partes.length;
    return { valor: Math.round(promedio * 100) / 100, base: partes.map((p) => p.base).join(' y ') };
}

function FilaIntegrante({
    integrante,
    pares,
    ocupado,
    onGuardar,
    onReabrir,
    onProponer,
    onDescartar,
}: {
    onProponer: () => void;
    onDescartar: () => void;
    integrante: IntegranteSeguimiento;
    pares: boolean;
    ocupado: boolean;
    onGuardar: (nota: number, observaciones: string) => void;
    onReabrir: () => void;
}) {
    const [valor, setValor] = useState(integrante.nota_individual === null ? '' : String(integrante.nota_individual));
    const [observaciones, setObservaciones] = useState(integrante.observaciones_individual ?? '');
    const [error, setError] = useState('');
    const sugerencia = sugerirNotaIndividual(integrante, pares);

    const guardar = () => {
        const numero = Number(valor);
        if (valor.trim() === '' || !Number.isFinite(numero) || numero < 0 || numero > 100) {
            return setError('Escribe una nota entre 0 y 100.');
        }
        setError('');
        onGuardar(numero, observaciones);
    };

    return (
        <div className="space-y-2 rounded-lg border border-border p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{integrante.nombre_completo}</h3>
                <p className="text-xs text-muted-foreground">
                    {integrante.acciones} acciones · tareas {integrante.tareas_completadas}/{integrante.tareas_asignadas}
                    {pares && integrante.valoracion_companeros !== null && ` · compañeros ${nota(integrante.valoracion_companeros)}/5`}
                    {pares && integrante.autoevaluacion !== null && ` · autoeval. ${integrante.autoevaluacion}/5`}
                </p>
            </div>

            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                Parte individual:{' '}
                {integrante.entrega_individual ? (
                    <>
                        <Badge tono="emerald">Entregada {fechaHora(integrante.entrega_individual)}</Badge>
                        <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={onReabrir}>
                            Reabrir
                        </button>
                    </>
                ) : (
                    <Badge tono="slate">Sin entregar</Badge>
                )}
            </p>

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

            {integrante.sugerencia_preguntas !== null && (
            <div className="space-y-1 text-xs">
                <button type="button" disabled={ocupado} className="font-medium text-primary hover:underline disabled:opacity-50" onClick={onProponer}>
                    {ocupado ? 'Procesando…' : 'Proponer nota con IA'}
                </button>
                {integrante.ia_propuesta && (
                    <div className="rounded-md border border-dashed border-border p-2">
                        <p className="font-semibold">
                            Propuesta de IA (no oficial): {integrante.ia_propuesta.nota ?? 'sin nota'}
                        </p>
                        <p className="whitespace-pre-line text-muted-foreground">{integrante.ia_propuesta.observaciones}</p>
                        {integrante.ia_propuesta.nota !== null && (
                            <button
                                type="button"
                                className="font-medium text-primary hover:underline"
                                onClick={() => {
                                    setValor(String(integrante.ia_propuesta?.nota));
                                    setObservaciones(integrante.ia_propuesta?.observaciones ?? '');
                                }}
                            >
                                Aceptar y editar
                            </button>
                        )}
                        <button type="button" disabled={ocupado} className="ml-3 font-medium text-destructive hover:underline disabled:opacity-50" onClick={onDescartar}>
                            Rechazar
                        </button>
                    </div>
                )}
            </div>
            )}

            {sugerencia && (
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    Referencia según {sugerencia.base}: <strong className="text-foreground">{nota(sugerencia.valor)}</strong>
                    <button type="button" className="font-medium text-primary underline-offset-2 hover:underline" onClick={() => setValor(String(sugerencia.valor))}>
                        Usar este valor
                    </button>
                </p>
            )}

            {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
            <div className="grid gap-2 sm:grid-cols-[7rem_1fr_auto] sm:items-end">
                <label className="text-xs font-medium">
                    Nota (0–100)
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
                <label className="text-xs font-medium">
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

function Dato({ etiqueta, valor, tono }: { etiqueta: string; valor: string; tono?: Tono }) {
    return (
        <div className="min-w-0 rounded-md bg-muted/50 px-2 py-1.5">
            <dt className="text-muted-foreground">{etiqueta}</dt>
            <dd className="mt-1 text-sm font-semibold tabular-nums">
                {tono ? <Badge tono={tono}>{valor}</Badge> : valor}
            </dd>
        </div>
    );
}
