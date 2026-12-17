'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Circle, Lock, Rocket, Undo2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card, CardHeader } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import { cn } from '@/lib/utils';

import { fechaHora, tipoEvaluacion } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal } from '../types';
import { useAccion } from '../useAccion';
import ContenidoGuardado from './ContenidoGuardado';
import { pasosGrupal, SECCION_DEL_PASO } from './MarcoEvaluacionGrupal';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
}
/**
 * Último paso: revisar todo y publicar (igual que el «Resumen» de la evaluación
 * individual). Ya publicada, muestra el estado y lleva a Resultados.
 */
export default function ResumenEvaluacionGrupal({ evaluacion, onCambio }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [confirmar, setConfirmar] = useState(false);
    const [confirmarBorrador, setConfirmarBorrador] = useState(false);
    const publicada = evaluacion.estado === 'publicada';
    const { pasos, problemas, advertencias } = evaluacion.preparacion;
    const titulosPasos = pasosGrupal(evaluacion.modalidad);
    // Mismo orden, numeración y nombres que la barra de pasos de arriba.
    const posicion = (ruta: string) => SECCION_DEL_PASO.indexOf(ruta as (typeof SECCION_DEL_PASO)[number]);
    const previos = pasos
        .filter((p) => p.clave !== 'publicar' && posicion(p.ruta) >= 0)
        .sort((a, b) => posicion(a.ruta) - posicion(b.ruta));
    const indiceActual = previos.findIndex((p) => !p.hecho);
    const listaParaPublicar = indiceActual === -1 && problemas.length === 0;

    const publicar = async () => {
        setConfirmar(false);
        const nueva = await ejecutar(
            () => servicio.publicar(evaluacion.id),
            'No se pudo publicar la evaluación',
            'Evaluación publicada: los estudiantes ya pueden verla.',
        );
        if (nueva) onCambio(nueva);
    };

    const volverABorrador = async () => {
        setConfirmarBorrador(false);
        const nueva = await ejecutar(
            () => servicio.despublicar(evaluacion.id),
            'No se pudo volver a borrador',
            'La evaluación volvió a borrador.',
        );
        if (nueva) onCambio(nueva);
    };

    return (
        <div className="space-y-5">
            {publicada ? (
                <Alerta tono="exito" titulo="La evaluación está publicada">
                    Los estudiantes con equipo ya pueden trabajar. Revisa el avance y pon las notas en la sección Resultados.
                </Alerta>
            ) : (
                <Alerta tono="info" titulo="Esta evaluación es un borrador">
                    Los estudiantes no la ven hasta que completes los pasos y la publiques.
                </Alerta>
            )}

            <Card className="space-y-4 p-5">
                <CardHeader
                    titulo={publicada ? 'Pasos completados' : 'Revisa antes de publicar'}
                    descripcion={publicada ? undefined : 'Cada paso lleva a su página. El siguiente pendiente aparece resaltado.'}
                />
                <ol className="space-y-2">
                    {previos.map((paso, indice) => {
                        const actual = !publicada && indice === indiceActual;
                        const futuro = !paso.hecho && !actual;
                        return (
                            <li
                                key={paso.clave}
                                className={cn(
                                    'flex flex-wrap items-center gap-3 rounded-lg border p-3',
                                    actual ? 'border-primary bg-primary/5' : 'border-border',
                                    futuro && 'opacity-70',
                                )}
                                aria-current={actual ? 'step' : undefined}
                            >
                                {paso.hecho ? (
                                    <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Completo" />
                                ) : futuro ? (
                                    <Lock className="size-5 shrink-0 text-muted-foreground" aria-label="Aún no" />
                                ) : (
                                    <Circle className="size-5 shrink-0 text-primary" aria-label="Pendiente" />
                                )}
                                <div className="min-w-0 flex-1">
                                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                                        {posicion(paso.ruta) + 1}. {titulosPasos[posicion(paso.ruta)] ?? paso.titulo}
                                        {actual && <Badge tono="blue">Sigue este paso</Badge>}
                                    </p>
                                    <p className="text-xs text-muted-foreground">{paso.detalle}</p>
                                </div>
                                <Link
                                    href={ROUTES.docente.evaluacionGrupalSeccion(evaluacion.id, paso.ruta)}
                                    className={actual ? FORM_PRIMARY : FORM_SECONDARY}
                                >
                                    {paso.hecho ? 'Revisar' : 'Completar'}
                                </Link>
                            </li>
                        );
                    })}
                </ol>
            </Card>

            <ContenidoGuardado evaluacion={evaluacion} />

            <Card className="space-y-2 p-5">
                <CardHeader titulo="Así la verán los estudiantes" />
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                    <Fila etiqueta="Tipo" valor={tipoEvaluacion(evaluacion.modalidad)} />
                    <Fila etiqueta="Equipos de hasta" valor={`${evaluacion.integrantes_por_equipo} integrantes`} />
                    <Fila etiqueta="Disponible desde" valor={fechaHora(evaluacion.disponible_desde)} />
                    <Fila etiqueta="Fecha límite" valor={fechaHora(evaluacion.disponible_hasta)} />
                    {evaluacion.modalidad === 'documento' ? (
                        <Fila etiqueta="Calificación" valor="Nota grupal aplicada por igual a todos" />
                    ) : (
                        <Fila etiqueta="Peso de las notas" valor={`${evaluacion.ponderacion_grupal}% equipo · ${100 - evaluacion.ponderacion_grupal}% individual`} />
                    )}
                    {evaluacion.modalidad !== 'documento' && (
                        <Fila etiqueta="Valoración entre compañeros" valor={evaluacion.evaluacion_pares ? 'Sí' : 'No'} />
                    )}
                    {evaluacion.modalidad !== 'documento' && <Fila etiqueta="Preguntas" valor={String(evaluacion.preguntas.length)} />}
                    {evaluacion.modalidad !== 'preguntas' && (
                        <Fila etiqueta="Documento guía" valor={evaluacion.guia?.nombre ?? 'Sin documento'} />
                    )}
                </dl>
            </Card>

            {!publicada && problemas.length > 0 && (
                <Alerta tono="aviso" titulo="Esto falta para poder publicar">
                    <ul className="list-disc space-y-0.5 pl-5">
                        {problemas.map((p) => (
                            <li key={p}>{p}</li>
                        ))}
                    </ul>
                </Alerta>
            )}
            {advertencias.length > 0 && (
                <Alerta tono="info" titulo="Conviene revisar (no impide publicar)">
                    <ul className="list-disc space-y-0.5 pl-5">
                        {advertencias.map((a) => (
                            <li key={a}>{a}</li>
                        ))}
                    </ul>
                </Alerta>
            )}

            <div className="flex flex-wrap justify-end gap-3">
                {publicada ? (
                    <button
                        type="button"
                        className={FORM_SECONDARY}
                        disabled={ocupado || evaluacion.tiene_trabajo}
                        title={evaluacion.tiene_trabajo ? 'Los estudiantes ya empezaron a trabajar' : undefined}
                        onClick={() => setConfirmarBorrador(true)}
                    >
                        <Undo2 className="size-4" aria-hidden="true" /> Volver a borrador
                    </button>
                ) : (
                    <button type="button" className={FORM_PRIMARY} disabled={ocupado || !listaParaPublicar} onClick={() => setConfirmar(true)}>
                        <Rocket className="size-4" aria-hidden="true" /> Publicar evaluación
                    </button>
                )}
            </div>

            {!publicada && (
                <div className="border-t border-border pt-4">
                    <Link
                        href={ROUTES.docente.evaluacionGrupalSeccion(evaluacion.id, 'configuracion')}
                        className={FORM_SECONDARY}
                    >
                        Paso anterior
                    </Link>
                </div>
            )}

            <ConfirmDialog
                abierto={confirmar}
                titulo="¿Publicar la evaluación?"
                textoConfirmar="Publicar"
                procesando={ocupado}
                onConfirmar={() => void publicar()}
                onCancelar={() => setConfirmar(false)}
            >
                Los estudiantes con equipo la verán de inmediato. Después podrás corregir detalles, pero ellos recibirán un aviso de cada cambio, y no
                podrás cambiar la modalidad cuando ya hayan empezado a trabajar.
            </ConfirmDialog>

            <ConfirmDialog
                abierto={confirmarBorrador && !evaluacion.tiene_trabajo}
                titulo="¿Volver la evaluación a borrador?"
                textoConfirmar="Sí, volver a borrador"
                procesando={ocupado}
                onConfirmar={() => void volverABorrador()}
                onCancelar={() => setConfirmarBorrador(false)}
            >
                La evaluación dejará de estar publicada y los estudiantes ya no podrán verla ni empezar a trabajar hasta que la publiques de nuevo.
                Se conservarán su configuración y contenido.
            </ConfirmDialog>
        </div>
    );
}

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string }) {
    return (
        <div className="flex justify-between gap-3 border-b border-border/60 py-1">
            <dt className="text-muted-foreground">{etiqueta}</dt>
            <dd className="text-right font-medium">{valor}</dd>
        </div>
    );
}
