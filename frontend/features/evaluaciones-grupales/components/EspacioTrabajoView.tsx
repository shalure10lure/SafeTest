'use client';

import { useState } from 'react';
import { Download, Trophy } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import BotonVolver from '@/components/ui/BotonVolver';
import { Badge, Card, CardHeader } from '@/components/ui/Card';
import { FORM_SECONDARY } from '@/components/ui/form-styles';
import { useToast } from '@/components/ui/ToastProvider';
import { ROUTES } from '@/constants/routes';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';
import { describirError } from '@/lib/mensajes';

import {
    ETIQUETA_MODO,
    ETIQUETA_VENTANA,
    EXAMEN_GRUPAL_PRESENCIAL_VISIBLE,
    fechaHora,
    nota,
    tipoEvaluacion,
} from '../formato';
import { descripcionCalificacion, partesEvaluacion } from '../mensajes';
import { estudianteGrupalService } from '../services/estudiante-grupal.service';
import type { EspacioTrabajo } from '../types';
import AvisosDocente from './AvisosDocente';
import EntregaEquipo from './EntregaEquipo';
import EntregaFinal from './EntregaFinal';
import EntregaIndividual from './EntregaIndividual';
import RespuestasPreguntas from './RespuestasPreguntas';
import TareasEquipo from './TareasEquipo';
import TextoMarkdown from './TextoMarkdown';
import ValoracionesEquipo from './ValoracionesEquipo';

export default function EspacioTrabajoView({ id }: { id: number }) {
    const { datos, cargando, error, estado } = useCargaPanel(
        () => estudianteGrupalService.obtener(id),
        'No se pudo cargar la evaluación grupal',
        id,
    );
    // Los cambios que devuelve el servidor se aplican sobre lo cargado, sin recargar toda la página.
    const [local, setLocal] = useState<EspacioTrabajo | null>(null);
    const [ahora] = useState(() => Date.now());
    const toast = useToast();
    const espacio = local && datos && local.evaluacion.id === datos.evaluacion.id ? local : datos;

    if (cargando && !espacio) return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando…</p>;
    if (error || !espacio) {
        return (
            <div className="space-y-4">
                <BotonVolver href={ROUTES.estudiante.evaluacionesGrupales}>Volver</BotonVolver>
                <Alerta tono="error" titulo={estado === 404 ? 'Esta evaluación no existe o no está disponible' : 'No se pudo cargar la evaluación'}>
                    {error}
                </Alerta>
            </div>
        );
    }
    if (!EXAMEN_GRUPAL_PRESENCIAL_VISIBLE && espacio.evaluacion.formato === 'presencial') {
        return (
            <div className="space-y-4">
                <BotonVolver href={ROUTES.estudiante.evaluacionesGrupales}>Volver</BotonVolver>
                <Alerta tono="info" titulo="Esta evaluación no está disponible">
                    El acceso a esta evaluación está oculto en la interfaz.
                </Alerta>
            </div>
        );
    }

    const { evaluacion, equipo } = espacio;
    const abierta = evaluacion.estado_ventana === 'abierta';
    // Fuera de fecha o tras la entrega final el trabajo del equipo queda en solo lectura.
    const trabajoBloqueado = !abierta || Boolean(equipo?.entregado);
    const soloLectura = trabajoBloqueado;
    // La parte individual se cierra con la entrega de cada estudiante, no con la del equipo.
    const individualBloqueado = !abierta || Boolean(espacio.individual?.entregada_en);
    const usaPreguntas = evaluacion.modalidad !== 'documento';
    const partes = partesEvaluacion(espacio);
    const usaDocumento = evaluacion.modalidad !== 'preguntas';
    const actualizar = (nuevo: EspacioTrabajo) => setLocal(nuevo);
    const registrarRespuesta = (preguntaId: number, texto: string, version: number) =>
        setLocal((previo) => {
            const base = previo && previo.evaluacion.id === espacio.evaluacion.id ? previo : espacio;
            return {
                ...base,
                preguntas: base.preguntas?.map((p) =>
                    p.id === preguntaId
                        ? {
                              ...p,
                              respuesta: {
                                  actualizado_en: new Date().toISOString(),
                                  actualizado_por: null,
                                  puntaje: null,
                                  retroalimentacion: null,
                                  ...p.respuesta,
                                  texto,
                                  version,
                              },
                          }
                        : p,
                ),
            };
        });

    return (
        <div className="space-y-5">
            <BotonVolver href={ROUTES.estudiante.evaluacionesGrupales}>Volver a mis evaluaciones grupales</BotonVolver>

            <header className="space-y-2">
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{evaluacion.titulo}</h1>
                <p className="text-sm text-muted-foreground">{[evaluacion.materia, evaluacion.paralelo].filter(Boolean).join(' · ')}</p>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge tono={abierta ? 'emerald' : 'slate'}>{ETIQUETA_VENTANA[evaluacion.estado_ventana]}</Badge>
                    <Badge tono="blue">{tipoEvaluacion(evaluacion.modalidad)}</Badge>
                    {usaPreguntas && <Badge tono="indigo">{ETIQUETA_MODO[evaluacion.modo_respuesta]}</Badge>}
                    <span className="text-muted-foreground">Fecha límite: {fechaHora(evaluacion.disponible_hasta)}</span>
                </div>
            </header>

            {evaluacion.estado_ventana === 'proxima' && (
                <Alerta tono="info" titulo="Esta actividad todavía no está disponible">
                    Podrás trabajar a partir del {fechaHora(evaluacion.disponible_desde)}.
                </Alerta>
            )}
            {evaluacion.estado_ventana === 'cerrada' && (
                <Alerta tono="aviso" titulo="La fecha límite ya pasó">
                    Puedes consultar el trabajo de tu equipo, pero ya no se pueden hacer cambios.
                </Alerta>
            )}

            <AvisosDocente avisos={espacio.avisos ?? []} ahora={ahora} />

            {!equipo ? (
                <Alerta tono="aviso" titulo="Todavía no tienes equipo en esta evaluación">
                    Tu docente debe asignarte a un equipo. Cuando lo haga, podrás trabajar desde esta misma pantalla.
                </Alerta>
            ) : (
                <>
                    {espacio.calificacion && (
                        <Resultado
                            calificacion={espacio.calificacion}
                            ponderacion={evaluacion.ponderacion_grupal}
                            conNotaIndividual={partes.notaIndividual}
                        />
                    )}
                    {espacio.aviso && <Alerta tono="aviso" titulo={espacio.aviso} />}

                    <Card className="space-y-3 p-5">
                        <CardHeader titulo="Qué hay que hacer" />
                        {evaluacion.descripcion && <p className="whitespace-pre-line text-sm">{evaluacion.descripcion}</p>}
                        {evaluacion.instrucciones && (
                            <div>
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Instrucciones</h3>
                                <TextoMarkdown texto={evaluacion.instrucciones} className="mt-1" />
                            </div>
                        )}
                        {evaluacion.rubrica && (
                            <div>
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Cómo se evalúa</h3>
                                <TextoMarkdown texto={evaluacion.rubrica} className="mt-1" />
                            </div>
                        )}
                        {usaDocumento && evaluacion.guia && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm">
                                <span className="min-w-0 truncate font-medium">{evaluacion.guia.nombre}</span>
                                <button
                                    type="button"
                                    className={FORM_SECONDARY}
                                    onClick={() =>
                                        void estudianteGrupalService
                                            .descargarGuia(evaluacion.id, evaluacion.guia?.nombre ?? 'guia')
                                            .catch((e) => {
                                                const { titulo, detalle } = describirError(e, 'No se pudo descargar el documento');
                                                toast.error(titulo, detalle);
                                            })
                                    }
                                >
                                    <Download className="size-4" aria-hidden="true" /> Descargar documento guía
                                </button>
                            </div>
                        )}
                        <p className="text-xs text-muted-foreground">
                            {descripcionCalificacion(evaluacion.modalidad, evaluacion.ponderacion_grupal)}
                        </p>
                    </Card>

                    <Card className="space-y-3 p-5">
                        <CardHeader titulo={`Tu equipo: ${equipo.nombre}`} />
                        <ul className="flex flex-wrap gap-2">
                            {equipo.integrantes.map((i) => (
                                <li key={i.estudiante_id}>
                                    <Badge tono={i.soy_yo ? 'violet' : 'slate'}>{i.soy_yo ? `${i.nombre_completo} (tú)` : i.nombre_completo}</Badge>
                                </li>
                            ))}
                        </ul>
                        {(espacio.otros_equipos?.length ?? 0) > 0 && (
                            <details className="text-sm">
                                <summary className="cursor-pointer text-xs font-medium text-primary">Ver los otros equipos</summary>
                                <ul className="mt-2 space-y-1">
                                    {espacio.otros_equipos?.map((otro) => (
                                        <li key={otro.id}>
                                            <strong>{otro.nombre}:</strong> {otro.integrantes.join(', ')}
                                        </li>
                                    ))}
                                </ul>
                            </details>
                        )}
                    </Card>

                    <TareasEquipo espacio={espacio} soloLectura={soloLectura} onActualizar={actualizar} />
                    {usaPreguntas && <RespuestasPreguntas espacio={espacio} bloqueadoEquipo={trabajoBloqueado} bloqueadoIndividual={individualBloqueado} onGuardada={registrarRespuesta} />}
                    {usaDocumento && <EntregaEquipo espacio={espacio} soloLectura={soloLectura} onActualizar={actualizar} />}
                    {!espacio.calificacion && <EntregaFinal espacio={espacio} fueraDeFecha={!abierta} onActualizar={actualizar} />}
                    {partes.entregaIndividual && (
                        <>
                            <ValoracionesEquipo espacio={espacio} soloLectura={individualBloqueado} onActualizar={actualizar} />
                            <EntregaIndividual espacio={espacio} fueraDeFecha={!abierta} onActualizar={actualizar} />
                        </>
                    )}

                    <Card className="space-y-3 p-5">
                        <CardHeader titulo="Actividad reciente del equipo" descripcion="Sirve como registro de quién hizo qué." />
                        {(espacio.actividad?.length ?? 0) === 0 && <p className="text-sm text-muted-foreground">Todavía no hay actividad.</p>}
                        <ul className="divide-y divide-border">
                            {espacio.actividad?.map((a) => (
                                <li key={a.id} className="py-2 text-sm">
                                    <span className="font-medium">{a.estudiante ?? 'Sistema'}</span> {a.detalle.charAt(0).toLowerCase() + a.detalle.slice(1)}
                                    <span className="block text-xs text-muted-foreground">{fechaHora(a.fecha)}</span>
                                </li>
                            ))}
                        </ul>
                    </Card>
                </>
            )}

        </div>
    );
}

function Resultado({
    calificacion,
    ponderacion,
    conNotaIndividual,
}: {
    calificacion: NonNullable<EspacioTrabajo['calificacion']>;
    ponderacion: number;
    conNotaIndividual: boolean;
}) {
    return (
        <Card className="space-y-4 border-success/40 p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Trophy className="size-4 text-success" aria-hidden="true" /> Tu calificación
            </h2>
            <dl className={`grid gap-3 ${conNotaIndividual ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                <div className="rounded-lg bg-muted/50 p-3">
                    <dt className="text-xs text-muted-foreground">
                        Nota del equipo{conNotaIndividual ? ` (${ponderacion}%)` : ''}
                    </dt>
                    <dd className="text-xl font-semibold tabular-nums">{nota(calificacion.nota_grupal)}</dd>
                </div>
                {conNotaIndividual && (
                    <div className="rounded-lg bg-muted/50 p-3">
                        <dt className="text-xs text-muted-foreground">Nota individual ({100 - ponderacion}%)</dt>
                        <dd className="text-xl font-semibold tabular-nums">{nota(calificacion.nota_individual)}</dd>
                    </div>
                )}
                <div className="rounded-lg bg-success-background p-3">
                    <dt className="text-xs text-muted-foreground">Calificación final</dt>
                    <dd className="text-2xl font-bold tabular-nums">
                        {calificacion.nota_final === null ? 'Pendiente' : `${nota(calificacion.nota_final)} / 100`}
                    </dd>
                </div>
            </dl>
            {calificacion.observaciones_equipo && (
                <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Observaciones para tu equipo</h3>
                    <p className="mt-1 whitespace-pre-line text-sm">{calificacion.observaciones_equipo}</p>
                </div>
            )}
            {conNotaIndividual && calificacion.observaciones_individual && (
                <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Observaciones para ti</h3>
                    <p className="mt-1 whitespace-pre-line text-sm">{calificacion.observaciones_individual}</p>
                </div>
            )}
        </Card>
    );
}
