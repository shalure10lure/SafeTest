'use client';

import { useState } from 'react';
import axios from 'axios';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader } from '@/components/ui/Card';
import { useToast } from '@/components/ui/ToastProvider';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { describirError } from '@/lib/mensajes';

import { Badge } from '@/components/ui/Card';

import { nota } from '../formato';
import { estudianteGrupalService as servicio } from '../services/estudiante-grupal.service';
import type { EspacioTrabajo } from '../types';

interface Props {
    espacio: EspacioTrabajo;
    /** Respuestas del equipo: bloqueadas tras la entrega final o fuera de fecha. */
    bloqueadoEquipo: boolean;
    /** Respuestas individuales: bloqueadas tras la entrega individual o fuera de fecha. */
    bloqueadoIndividual: boolean;
    onGuardada: (preguntaId: number, texto: string, version: number) => void;
}

interface Conflicto {
    mensaje: string;
    actual: { texto: string; version: number } | null;
}

function PreguntaItem({
    espacioId,
    pregunta,
    colaborativa,
    soloLectura,
    indice,
    onGuardada,
}: {
    onGuardada: (preguntaId: number, texto: string, version: number) => void;
    espacioId: number;
    pregunta: NonNullable<EspacioTrabajo['preguntas']>[number];
    colaborativa: boolean;
    soloLectura: boolean;
    indice: number;
}) {
    const toast = useToast();
    const [texto, setTexto] = useState(pregunta.respuesta?.texto ?? '');
    const [version, setVersion] = useState(pregunta.respuesta?.version ?? 0);
    const [guardado, setGuardado] = useState(pregunta.respuesta?.texto ?? '');
    const [calificacion, setCalificacion] = useState({
        puntaje: pregunta.respuesta?.puntaje ?? null,
        retroalimentacion: pregunta.respuesta?.retroalimentacion ?? null,
    });
    const [ocupado, setOcupado] = useState(false);
    const [conflicto, setConflicto] = useState<Conflicto | null>(null);
    const sinGuardar = texto !== guardado;
    const respondida = Boolean(guardado.trim());

    const guardar = async () => {
        setOcupado(true);
        try {
            const r = await servicio.guardarRespuesta(espacioId, pregunta.id, texto, version);
            if (texto !== guardado) setCalificacion({ puntaje: null, retroalimentacion: null });
            setVersion(r.version);
            setGuardado(r.texto);
            onGuardada(pregunta.id, r.texto, r.version);
            setConflicto(null);
            toast.exito(`Respuesta ${indice + 1} guardada.`);
        } catch (error) {
            if (axios.isAxiosError<Conflicto & { codigo?: string; message: string }>(error) && error.response?.data?.codigo === 'edicion_simultanea') {
                const datos = error.response.data;
                const actual = (datos as unknown as { actual: Conflicto['actual'] }).actual;
                if (actual && actual.texto !== guardado) setCalificacion({ puntaje: null, retroalimentacion: null });
                setConflicto({ mensaje: datos.message, actual });
            } else {
                const { titulo, detalle } = describirError(error, 'No se pudo guardar la respuesta');
                toast.error(titulo, detalle);
            }
        } finally {
            setOcupado(false);
        }
    };

    const usarVersionDelEquipo = () => {
        if (!conflicto?.actual) return;
        if (conflicto.actual.texto !== guardado) setCalificacion({ puntaje: null, retroalimentacion: null });
        setTexto(conflicto.actual.texto);
        setGuardado(conflicto.actual.texto);
        setVersion(conflicto.actual.version);
        setConflicto(null);
    };

    const conservarMia = () => {
        // Se mantiene lo que escribí, pero sobre la versión más reciente: así el próximo guardado es intencional.
        if (conflicto?.actual) setVersion(conflicto.actual.version);
        setConflicto(null);
    };

    return (
        <div className="space-y-3 rounded-lg border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">
                    {indice + 1}. {pregunta.enunciado}{' '}
                    <span className="font-normal text-muted-foreground">({nota(pregunta.puntaje)} pts)</span>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                    <Badge tono={colaborativa ? 'blue' : 'violet'}>{colaborativa ? 'Respuesta del equipo' : 'Tu respuesta individual'}</Badge>
                    <Badge tono={respondida ? 'emerald' : 'slate'}>{respondida ? 'Respuesta guardada' : 'Sin respuesta guardada'}</Badge>
                </div>
            </div>
            {soloLectura && (
                <p className="text-xs text-muted-foreground">
                    {colaborativa ? 'Trabajo del equipo entregado o fuera de fecha: solo lectura.' : 'Tu parte individual está entregada o fuera de fecha: solo lectura.'}
                </p>
            )}

            {conflicto && (
                <Alerta tono="aviso" titulo="Tu equipo modificó esta respuesta">
                    <p>{conflicto.mensaje}</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                        <button type="button" className={FORM_SECONDARY} onClick={usarVersionDelEquipo}>Ver la versión del equipo</button>
                        <button type="button" className={FORM_SECONDARY} onClick={conservarMia}>Conservar la mía</button>
                    </div>
                </Alerta>
            )}

            <textarea
                className={`${FORM_INPUT} min-h-32`}
                value={texto}
                maxLength={20000}
                readOnly={soloLectura}
                placeholder={soloLectura ? 'No hay una respuesta guardada para esta pregunta.' : 'Escribe tu respuesta…'}
                aria-label={`Respuesta a la pregunta ${indice + 1}`}
                onChange={(e) => setTexto(e.target.value)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                    {colaborativa && pregunta.respuesta?.actualizado_por
                        ? `Última edición: ${pregunta.respuesta.actualizado_por}`
                        : sinGuardar
                          ? 'Cambios sin guardar'
                          : guardado
                            ? 'Guardado'
                            : ''}
                </span>
                {!soloLectura && (
                    <button type="button" className={FORM_PRIMARY} disabled={ocupado || !sinGuardar || conflicto !== null} onClick={() => void guardar()}>
                        {ocupado ? 'Guardando…' : 'Guardar respuesta'}
                    </button>
                )}
            </div>

            {calificacion.puntaje !== null && (
                <div className="rounded-md bg-muted/50 p-3 text-sm">
                    <p className="font-medium">
                        Puntaje: {nota(calificacion.puntaje)} / {nota(pregunta.puntaje)}
                    </p>
                    {calificacion.retroalimentacion && <p className="mt-1 text-muted-foreground">{calificacion.retroalimentacion}</p>}
                </div>
            )}
        </div>
    );
}

export default function RespuestasPreguntas({ espacio, bloqueadoEquipo, bloqueadoIndividual, onGuardada }: Props) {
    const preguntas = espacio.preguntas ?? [];

    return (
        <Card className="space-y-4 p-5">
            <CardHeader
                titulo="Preguntas"
                descripcion="En las preguntas del equipo, lo que guarde un integrante lo ve todo el equipo. En las individuales, solo tú y tu docente ven tu respuesta."
            />
            {preguntas.length === 0 && (
                <p className="rounded-lg border border-dashed border-border bg-muted/30 px-4 py-6 text-center text-sm text-muted-foreground">
                    Aún no hay preguntas para responder.
                </p>
            )}
            {preguntas.map((pregunta, indice) => (
                <PreguntaItem
                    key={pregunta.id}
                    espacioId={espacio.evaluacion.id}
                    pregunta={pregunta}
                    colaborativa={pregunta.modo_respuesta === 'colaborativa'}
                    soloLectura={pregunta.modo_respuesta === 'colaborativa' ? bloqueadoEquipo : bloqueadoIndividual}
                    indice={indice}
                    onGuardada={onGuardada}
                />
            ))}
        </Card>
    );
}
