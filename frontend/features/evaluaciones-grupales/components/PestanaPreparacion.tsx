'use client';

import { useState } from 'react';
import { CheckCircle2, Circle, Lock, Rocket, Undo2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card, CardHeader } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { cn } from '@/lib/utils';

import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
    onIrA: (pestana: 'configuracion' | 'preguntas' | 'equipos') => void;
}

/**
 * Guía de preparación en orden. Un solo paso es «el actual»: el primero que
 * falta. Los siguientes se muestran apagados para que el docente sepa qué
 * sigue, sin ofrecerle todo a la vez.
 */
export default function PestanaPreparacion({ evaluacion, onCambio, onIrA }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [confirmar, setConfirmar] = useState(false);
    const publicada = evaluacion.estado === 'publicada';
    const { pasos, problemas, advertencias } = evaluacion.preparacion;
    const pasosPrevios = pasos.filter((p) => p.clave !== 'publicar');
    const indiceActual = pasosPrevios.findIndex((p) => !p.hecho);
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
                    Los estudiantes con equipo ya pueden trabajar. Sigue el avance en «Seguimiento y notas». Si cambias algo desde la
                    pestaña Configuración o Preguntas, los estudiantes verán un aviso con lo que cambió.
                </Alerta>
            ) : (
                <Alerta tono="info" titulo="Esta evaluación es un borrador">
                    Los estudiantes no la ven hasta que completes los pasos y la publiques.
                </Alerta>
            )}

            <Card className="space-y-4 p-5">
                <CardHeader
                    titulo={publicada ? 'Pasos completados' : 'Sigue estos pasos en orden'}
                    descripcion={publicada ? undefined : 'Completa cada paso; el siguiente se activa cuando termines.'}
                />
                <ol className="space-y-2">
                    {pasosPrevios.map((paso, indice) => {
                        const actual = !publicada && indice === indiceActual;
                        const pendienteFuturo = !paso.hecho && !actual;
                        return (
                            <li
                                key={paso.clave}
                                className={cn(
                                    'flex flex-wrap items-center gap-3 rounded-lg border p-3',
                                    actual ? 'border-primary bg-primary/5' : 'border-border',
                                    pendienteFuturo && 'opacity-60',
                                )}
                                aria-current={actual ? 'step' : undefined}
                            >
                                {paso.hecho ? (
                                    <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Completo" />
                                ) : pendienteFuturo ? (
                                    <Lock className="size-5 shrink-0 text-muted-foreground" aria-label="Aún no disponible" />
                                ) : (
                                    <Circle className="size-5 shrink-0 text-primary" aria-label="Pendiente" />
                                )}
                                <div className="min-w-0 flex-1">
                                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                                        {indice + 1}. {paso.titulo}
                                        {actual && <Badge tono="blue">Sigue este paso</Badge>}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {pendienteFuturo ? `Primero completa el paso ${indiceActual + 1}. ${paso.detalle}` : paso.detalle}
                                    </p>
                                </div>
                                {paso.pestana !== 'preparacion' && (
                                    <button
                                        type="button"
                                        className={actual ? FORM_PRIMARY : FORM_SECONDARY}
                                        onClick={() => onIrA(paso.pestana as 'configuracion' | 'preguntas' | 'equipos')}
                                    >
                                        {paso.hecho ? 'Revisar' : 'Completar'}
                                    </button>
                                )}
                            </li>
                        );
                    })}

                    <li
                        className={cn(
                            'flex flex-wrap items-center gap-3 rounded-lg border p-3',
                            listaParaPublicar && !publicada ? 'border-primary bg-primary/5' : 'border-border',
                            !listaParaPublicar && !publicada && 'opacity-60',
                        )}
                    >
                        {publicada ? (
                            <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Completo" />
                        ) : listaParaPublicar ? (
                            <Circle className="size-5 shrink-0 text-primary" aria-label="Pendiente" />
                        ) : (
                            <Lock className="size-5 shrink-0 text-muted-foreground" aria-label="Aún no disponible" />
                        )}
                        <div className="min-w-0 flex-1">
                            <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                                {pasosPrevios.length + 1}. Publica la evaluación
                                {listaParaPublicar && !publicada && <Badge tono="blue">Todo listo</Badge>}
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {publicada ? 'Los estudiantes ya la ven.' : listaParaPublicar ? 'Los estudiantes la verán al instante.' : 'Se activa cuando completes los pasos anteriores.'}
                            </p>
                        </div>
                        {publicada ? (
                            <button
                                type="button"
                                className={FORM_SECONDARY}
                                disabled={ocupado || evaluacion.tiene_trabajo}
                                title={evaluacion.tiene_trabajo ? 'Los estudiantes ya empezaron a trabajar' : undefined}
                                onClick={() => void volverABorrador()}
                            >
                                <Undo2 className="size-4" aria-hidden="true" /> Volver a borrador
                            </button>
                        ) : (
                            <button
                                type="button"
                                className={FORM_PRIMARY}
                                disabled={ocupado || !listaParaPublicar}
                                onClick={() => setConfirmar(true)}
                            >
                                <Rocket className="size-4" aria-hidden="true" /> Publicar
                            </button>
                        )}
                    </li>
                </ol>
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

            <ConfirmDialog
                abierto={confirmar}
                titulo="¿Publicar la evaluación?"
                textoConfirmar="Publicar"
                procesando={ocupado}
                onConfirmar={() => void publicar()}
                onCancelar={() => setConfirmar(false)}
            >
                Los estudiantes con equipo la verán de inmediato. Después de publicar podrás corregir detalles, pero los estudiantes recibirán un
                aviso de cada cambio, y no podrás cambiar la modalidad cuando ya hayan empezado a trabajar.
            </ConfirmDialog>
        </div>
    );
}
