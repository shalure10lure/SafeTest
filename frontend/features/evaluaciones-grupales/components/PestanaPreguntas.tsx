'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card } from '@/components/ui/Card';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';

import { nota } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal, PreguntaEditable } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
}

export default function PestanaPreguntas({ evaluacion, onCambio }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [preguntas, setPreguntas] = useState<PreguntaEditable[]>(
        evaluacion.preguntas.map((p) => ({ id: p.id, enunciado: p.enunciado, puntaje: p.puntaje })),
    );
    const [error, setError] = useState('');

    if (evaluacion.modalidad === 'documento') {
        return (
            <Alerta tono="info" titulo="Esta evaluación es solo de documento">
                Para agregar preguntas, cambia la modalidad a «Preguntas» o «Preguntas y documento» en la pestaña
                Configuración.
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

    const guardar = async () => {
        setError('');
        if (preguntas.some((p) => !p.enunciado.trim())) return setError('Hay preguntas sin enunciado.');
        if (preguntas.some((p) => !(p.puntaje > 0))) return setError('Cada pregunta debe valer más de 0 puntos.');

        const nueva = await ejecutar(
            () => servicio.guardarPreguntas(evaluacion.id, preguntas),
            'No se pudieron guardar las preguntas',
            'Preguntas guardadas.',
        );
        if (nueva) {
            onCambio(nueva);
            setPreguntas(nueva.preguntas.map((p) => ({ id: p.id, enunciado: p.enunciado, puntaje: p.puntaje })));
        }
    };

    return (
        <div className="space-y-4">
            <Alerta tono="info">
                Son preguntas abiertas propias de esta actividad. Tú calificas cada respuesta; el puntaje de cada pregunta
                sirve para calcular un porcentaje sugerido, que luego conviertes en nota.
            </Alerta>
            {error && <Alerta tono="error" titulo={error} />}

            {preguntas.length === 0 && (
                <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                    Aún no hay preguntas. Agrega la primera.
                </p>
            )}

            {preguntas.map((pregunta, indice) => (
                <Card key={pregunta.id ?? `nueva-${indice}`} className="space-y-3 p-4">
                    <div className="flex items-center justify-between gap-2">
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
                    <label className="flex items-center gap-2 text-sm">
                        Puntaje
                        <input
                            type="number"
                            min={0.01}
                            step={0.25}
                            className={`${FORM_INPUT} max-w-28`}
                            value={pregunta.puntaje}
                            onChange={(e) => cambiar(indice, { puntaje: Number(e.target.value) })}
                        />
                    </label>
                </Card>
            ))}

            <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                    type="button"
                    className={FORM_SECONDARY}
                    onClick={() => setPreguntas((l) => [...l, { enunciado: '', puntaje: 1 }])}
                    disabled={preguntas.length >= 50}
                >
                    <Plus className="size-4" aria-hidden="true" /> Agregar pregunta
                </button>
                <div className="flex items-center gap-4">
                    <span className="text-sm text-muted-foreground">Total: {nota(total)} puntos</span>
                    <button type="button" className={FORM_PRIMARY} disabled={ocupado} onClick={() => void guardar()}>
                        {ocupado ? 'Guardando…' : 'Guardar preguntas'}
                    </button>
                </div>
            </div>
        </div>
    );
}
