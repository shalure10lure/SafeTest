'use client';

import { useState } from 'react';
import { CheckCircle2, Circle, Rocket, Undo2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';

import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
    onIrA: (pestana: 'configuracion' | 'preguntas' | 'equipos') => void;
}

/** Lista de pasos que el docente sigue hasta publicar, con el estado de cada uno. */
export default function PestanaPreparacion({ evaluacion, onCambio, onIrA }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [confirmar, setConfirmar] = useState(false);
    const publicada = evaluacion.estado === 'publicada';
    const usaPreguntas = evaluacion.modalidad !== 'documento';
    const { problemas, advertencias } = evaluacion.preparacion;

    const pasos = [
        {
            titulo: 'Configurar la evaluación',
            ok: !problemas.some((p) => p.startsWith('Escribe las instrucciones') || p.startsWith('La fecha límite')),
            ir: 'configuracion' as const,
            texto: 'Instrucciones, rúbrica, fechas y ponderación.',
        },
        ...(usaPreguntas
            ? [
                  {
                      titulo: 'Escribir las preguntas',
                      ok: evaluacion.preguntas.length > 0,
                      ir: 'preguntas' as const,
                      texto: `${evaluacion.preguntas.length} pregunta(s) creadas.`,
                  },
              ]
            : []),
        {
            titulo: 'Formar los equipos',
            ok: !problemas.some((p) => p.includes('equipos')),
            ir: 'equipos' as const,
            texto: 'Manual o automáticamente, con los estudiantes del paralelo.',
        },
    ];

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
                    Los estudiantes con equipo ya pueden trabajar. Sigue el avance en la pestaña «Seguimiento y notas».
                </Alerta>
            ) : (
                <Alerta tono="info" titulo="Esta evaluación es un borrador">
                    Los estudiantes no la ven hasta que la publiques.
                </Alerta>
            )}

            <Card className="space-y-4 p-5">
                <CardHeader titulo="Pasos para publicar" descripcion="Completa los pasos y publica cuando esté lista." />
                <ol className="space-y-2">
                    {pasos.map((paso, indice) => (
                        <li
                            key={paso.titulo}
                            className="flex items-center gap-3 rounded-lg border border-border p-3"
                        >
                            {paso.ok ? (
                                <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Completo" />
                            ) : (
                                <Circle className="size-5 shrink-0 text-muted-foreground" aria-label="Pendiente" />
                            )}
                            <div className="min-w-0 flex-1">
                                <p className="text-sm font-medium">
                                    {indice + 1}. {paso.titulo}
                                </p>
                                <p className="text-xs text-muted-foreground">{paso.texto}</p>
                            </div>
                            <button type="button" className={FORM_SECONDARY} onClick={() => onIrA(paso.ir)}>
                                {paso.ok ? 'Revisar' : 'Completar'}
                            </button>
                        </li>
                    ))}
                </ol>
            </Card>

            {!publicada && problemas.length > 0 && (
                <Alerta tono="aviso" titulo="Falta para poder publicar">
                    <ul className="list-disc space-y-0.5 pl-5">
                        {problemas.map((p) => (
                            <li key={p}>{p}</li>
                        ))}
                    </ul>
                </Alerta>
            )}

            {advertencias.length > 0 && (
                <Alerta tono="info" titulo="Conviene revisar">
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
                        onClick={() => void volverABorrador()}
                    >
                        <Undo2 className="size-4" aria-hidden="true" /> Volver a borrador
                    </button>
                ) : (
                    <button
                        type="button"
                        className={FORM_PRIMARY}
                        disabled={ocupado || problemas.length > 0}
                        onClick={() => setConfirmar(true)}
                    >
                        <Rocket className="size-4" aria-hidden="true" /> Publicar evaluación
                    </button>
                )}
            </div>

            <ConfirmDialog
                abierto={confirmar}
                titulo="¿Publicar la evaluación?"
                textoConfirmar="Publicar"
                procesando={ocupado}
                onConfirmar={() => void publicar()}
                onCancelar={() => setConfirmar(false)}
            >
                Los estudiantes con equipo la verán de inmediato. Después de publicar no podrás cambiar la modalidad una vez
                que empiecen a trabajar.
            </ConfirmDialog>
        </div>
    );
}
