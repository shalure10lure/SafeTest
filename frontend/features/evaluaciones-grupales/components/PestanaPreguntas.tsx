'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';

import { nota } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal, ModoRespuesta, PreguntaEditable } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
}

const MODOS: { valor: ModoRespuesta; etiqueta: string }[] = [
    { valor: 'colaborativa', etiqueta: 'Una respuesta por equipo' },
    { valor: 'individual', etiqueta: 'Cada integrante responde' },
];

export default function PestanaPreguntas({ evaluacion, onCambio }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [preguntas, setPreguntas] = useState<PreguntaEditable[]>(
        evaluacion.preguntas.map((p) => ({ id: p.id, enunciado: p.enunciado, puntaje: p.puntaje, modo_respuesta: p.modo_respuesta })),
    );
    const [error, setError] = useState('');
    const [pidiendoAviso, setPidiendoAviso] = useState(false);
    const [aviso, setAviso] = useState('');
    const publicada = evaluacion.estado === 'publicada';

    if (evaluacion.modalidad === 'documento') {
        return (
            <Alerta tono="info" titulo="Esta evaluación es solo de documento">
                Para agregar preguntas, cambia la modalidad a «Preguntas» o «Preguntas y documento» en la pestaña Configuración.
            </Alerta>
        );
    }

    const total = preguntas.reduce((suma, p) => suma + (Number.isFinite(p.puntaje) ? p.puntaje : 0), 0);

    const cambiar = (indice: number, cambios: Partial<PreguntaEditable>) =>
        setPreguntas((lista) => lista.map((p, i) => (i === indice ? { ...p, ...cambios } : p)));

    const mover = (indice: number, delta: -1 | 1) =>
        setPreguntas((lista) => {
            const destino = indice + delta;
            if (destino < 0 || destino >= lista.length) return lista;
            const copia = [...lista];
            [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
            return copia;
        });

    const validar = (): boolean => {
        setError('');
        if (preguntas.some((p) => !p.enunciado.trim())) {
            setError('Hay preguntas sin enunciado.');
            return false;
        }
        if (preguntas.some((p) => !(p.puntaje > 0))) {
            setError('Cada pregunta debe valer más de 0 puntos.');
            return false;
        }
        return true;
    };

    const guardar = async (notaAviso?: string) => {
        setPidiendoAviso(false);
        const nueva = await ejecutar(
            () => servicio.guardarPreguntas(evaluacion.id, preguntas, notaAviso?.trim() || undefined),
            'No se pudieron guardar las preguntas',
            publicada ? 'Preguntas guardadas. Los estudiantes verán un aviso del cambio.' : 'Preguntas guardadas.',
        );
        if (nueva) {
            onCambio(nueva);
            setAviso('');
            setPreguntas(nueva.preguntas.map((p) => ({ id: p.id, enunciado: p.enunciado, puntaje: p.puntaje, modo_respuesta: p.modo_respuesta })));
        }
    };

    const alGuardar = () => {
        if (!validar()) return;
        if (publicada) setPidiendoAviso(true);
        else void guardar();
    };

    return (
        <div className="space-y-4">
            <Alerta tono="info" titulo="Cómo funcionan las preguntas">
                Son preguntas abiertas de esta actividad. <strong>En cada una</strong> eliges si responde el equipo (una sola respuesta,
                escrita entre todos) o cada integrante (respuesta propia). Tú calificas cada respuesta.
            </Alerta>
            {publicada && (
                <Alerta tono="aviso" titulo="Evaluación publicada">
                    Si cambias preguntas, los estudiantes verán un aviso. No puedes cambiar quién responde una pregunta que ya tiene respuestas.
                </Alerta>
            )}
            {error && <Alerta tono="error" titulo={error} />}

            {preguntas.length === 0 && (
                <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                    Aún no hay preguntas. Agrega la primera.
                </p>
            )}

            {preguntas.map((pregunta, indice) => (
                <Card key={pregunta.id ?? `nueva-${indice}`} className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">Pregunta {indice + 1}</h3>
                        <div className="flex gap-1">
                            <button type="button" className={FORM_SECONDARY} aria-label="Subir" onClick={() => mover(indice, -1)} disabled={indice === 0}>
                                <ArrowUp className="size-4" />
                            </button>
                            <button type="button" className={FORM_SECONDARY} aria-label="Bajar" onClick={() => mover(indice, 1)} disabled={indice === preguntas.length - 1}>
                                <ArrowDown className="size-4" />
                            </button>
                            <button
                                type="button"
                                className={FORM_SECONDARY}
                                aria-label={`Eliminar pregunta ${indice + 1}`}
                                onClick={() => setPreguntas((l) => l.filter((_, i) => i !== indice))}
                            >
                                <Trash2 className="size-4 text-destructive" />
                            </button>
                        </div>
                    </div>
                    <textarea
                        className={`${FORM_INPUT} min-h-24`}
                        value={pregunta.enunciado}
                        maxLength={4000}
                        aria-label={`Enunciado de la pregunta ${indice + 1}`}
                        onChange={(e) => cambiar(indice, { enunciado: e.target.value })}
                    />
                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-sm font-medium">
                            ¿Quién responde?
                            <select
                                className={FORM_INPUT}
                                value={pregunta.modo_respuesta}
                                onChange={(e) => cambiar(indice, { modo_respuesta: e.target.value as ModoRespuesta })}
                            >
                                {MODOS.map((m) => (
                                    <option key={m.valor} value={m.valor}>
                                        {m.etiqueta}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="text-sm font-medium">
                            Puntaje
                            <input
                                type="number"
                                min={0.01}
                                step={0.25}
                                className={FORM_INPUT}
                                value={pregunta.puntaje}
                                onChange={(e) => cambiar(indice, { puntaje: Number(e.target.value) })}
                            />
                        </label>
                    </div>
                </Card>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                    type="button"
                    className={FORM_SECONDARY}
                    onClick={() => setPreguntas((l) => [...l, { enunciado: '', puntaje: 1, modo_respuesta: evaluacion.modo_respuesta }])}
                    disabled={preguntas.length >= 50}
                >
                    <Plus className="size-4" aria-hidden="true" /> Agregar pregunta
                </button>
                <div className="flex flex-wrap items-center gap-4">
                    <span className="text-sm text-muted-foreground">Total: {nota(total)} puntos</span>
                    <button type="button" className={FORM_PRIMARY} disabled={ocupado} onClick={alGuardar}>
                        {ocupado ? 'Guardando…' : 'Guardar preguntas'}
                    </button>
                </div>
            </div>

            <ConfirmDialog
                abierto={pidiendoAviso}
                titulo="Avisar a los estudiantes"
                textoConfirmar="Guardar y avisar"
                procesando={ocupado}
                onConfirmar={() => void guardar(aviso)}
                onCancelar={() => setPidiendoAviso(false)}
            >
                <p>La evaluación ya está publicada. Los estudiantes verán el aviso «Se modificaron las preguntas».</p>
                <label className="mt-3 block text-sm font-medium">
                    Mensaje adicional <span className="font-normal text-muted-foreground">(opcional)</span>
                    <textarea
                        className={`${FORM_INPUT} mt-1 min-h-20`}
                        maxLength={400}
                        value={aviso}
                        placeholder="Ej.: Agregué la pregunta 3, no afecta lo que ya respondieron."
                        onChange={(e) => setAviso(e.target.value)}
                    />
                </label>
            </ConfirmDialog>
        </div>
    );
}
