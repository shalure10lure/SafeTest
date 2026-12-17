'use client';

import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';

import { nota } from '../formato';
import PropuestasPreguntas, { normalizarEnunciadoPregunta } from './PropuestasPreguntas';
import CampoMotivo, { MOTIVO_MINIMO } from './CampoMotivo';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal, GuardadoPaso, ModoRespuesta, PreguntaEditable } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    contenidoIaPendiente?: boolean;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
    /** En borrador, el «Siguiente» del paso guarda a través de esta referencia. */
    ref?: Ref<GuardadoPaso>;
}

const MODOS: { valor: ModoRespuesta; etiqueta: string }[] = [
    { valor: 'colaborativa', etiqueta: 'Una respuesta por equipo' },
    { valor: 'individual', etiqueta: 'Cada integrante responde' },
];

export default function PestanaPreguntas({ evaluacion, contenidoIaPendiente = false, onCambio, ref }: Props) {
    const contenedor = useRef<HTMLDivElement>(null);
    const { ocupado, ejecutar } = useAccion();
    const [preguntas, setPreguntas] = useState<PreguntaEditable[]>(
        evaluacion.preguntas.map((p) => ({ id: p.id, enunciado: p.enunciado, puntaje: p.puntaje, modo_respuesta: p.modo_respuesta })),
    );
    const [error, setError] = useState('');
    const [pidiendoAviso, setPidiendoAviso] = useState(false);
    const [preguntaAEliminar, setPreguntaAEliminar] = useState<number | null>(null);
    const [aviso, setAviso] = useState('');
    const [intento, setIntento] = useState(false);
    const publicada = evaluacion.estado === 'publicada';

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
        if (
            preguntas.some(
                (p) =>
                    !Number.isFinite(p.puntaje) ||
                    p.puntaje < 0.01 ||
                    p.puntaje > 1000 ||
                    Number(p.puntaje.toFixed(2)) !== p.puntaje,
            )
        ) {
            setError('Cada puntaje debe ser mayor que 0, no superar 1000 y admitir hasta 2 decimales.');
            return false;
        }
        return true;
    };

    const guardar = async (notaAviso?: string) => {
        setPidiendoAviso(false);
        setIntento(false);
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
        return Boolean(nueva);
    };

    useImperativeHandle(ref, () => ({
        guardar: async () => {
            if (validar()) return guardar();
            contenedor.current?.scrollIntoView?.({ behavior: 'smooth' });
            return false;
        },
    }));

    const alGuardar = () => {
        if (!validar()) return;
        if (publicada) setPidiendoAviso(true);
        else void guardar();
    };

    if (evaluacion.modalidad === 'documento') {
        return (
            <Alerta tono="info" titulo="Esta evaluación es solo de documento">
                Para agregar preguntas, cambia la modalidad a «Preguntas» o «Preguntas y documento» en la pestaña Configuración.
            </Alerta>
        );
    }

    return (
        <div ref={contenedor} className="space-y-4">
            {publicada && (
                <Alerta tono="aviso" titulo="Evaluación publicada">
                    Si cambias preguntas debes indicar el motivo; los estudiantes verán un aviso. No puedes cambiar quién responde una pregunta que ya tiene respuestas.
                </Alerta>
            )}
            {error && <Alerta tono="error" titulo={error} />}

            <PropuestasPreguntas
                evaluacionId={evaluacion.id}
                lleno={preguntas.length >= 50}
                existentes={preguntas.map((pregunta) => pregunta.enunciado)}
                puedeGenerar={
                    !contenidoIaPendiente &&
                    Boolean(evaluacion.instrucciones?.trim()) &&
                    Boolean(evaluacion.rubrica?.trim())
                }
                onAgregar={(enunciado) =>
                    setPreguntas((l) =>
                        l.length >= 50 ||
                        l.some(
                            (p) =>
                                normalizarEnunciadoPregunta(p.enunciado) ===
                                normalizarEnunciadoPregunta(enunciado),
                        )
                            ? l
                            : [...l, { enunciado: enunciado.slice(0, 4000), puntaje: 1, modo_respuesta: evaluacion.modo_respuesta }],
                    )
                }
            />

            {preguntas.length === 0 && (
                <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                    Aún no hay preguntas. Agrega la primera.
                </p>
            )}

            {preguntas.map((pregunta, indice) => (
                <Card key={pregunta.id ?? `nueva-${indice}`} className="space-y-4 border-l-4 border-l-primary/60 p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-2">
                            <h3 className="text-sm font-semibold">Pregunta {indice + 1}</h3>
                            <div className="flex flex-wrap gap-2">
                                <Badge tono={pregunta.modo_respuesta === 'colaborativa' ? 'blue' : 'violet'}>
                                    {pregunta.modo_respuesta === 'colaborativa' ? 'Una respuesta por equipo' : 'Cada integrante responde'}
                                </Badge>
                                <Badge tono="slate">{nota(pregunta.puntaje)} pts</Badge>
                            </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1" role="group" aria-label={`Acciones de la pregunta ${indice + 1}`}>
                            <button
                                type="button"
                                className={FORM_SECONDARY}
                                aria-label={`Mover pregunta ${indice + 1} hacia arriba`}
                                title="Mover arriba"
                                onClick={() => mover(indice, -1)}
                                disabled={indice === 0}
                            >
                                <ArrowUp className="size-4" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                className={FORM_SECONDARY}
                                aria-label={`Mover pregunta ${indice + 1} hacia abajo`}
                                title="Mover abajo"
                                onClick={() => mover(indice, 1)}
                                disabled={indice === preguntas.length - 1}
                            >
                                <ArrowDown className="size-4" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                className={FORM_SECONDARY}
                                aria-label={`Eliminar pregunta ${indice + 1}`}
                                title="Eliminar pregunta"
                                onClick={() => setPreguntaAEliminar(indice)}
                            >
                                <Trash2 className="size-4 text-destructive" aria-hidden="true" />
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
                                max={1000}
                                step={0.01}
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
                    <div className="text-right">
                        <p className="text-xs text-muted-foreground">Preguntas: {preguntas.length}/50</p>
                        <p className="text-sm font-medium">Total: {nota(total)} puntos</p>
                    </div>
                    {publicada && (
                        <button type="button" className={FORM_PRIMARY} disabled={ocupado} onClick={alGuardar}>
                            {ocupado ? 'Guardando…' : 'Guardar preguntas'}
                        </button>
                    )}
                </div>
            </div>

            <ConfirmDialog
                abierto={preguntaAEliminar !== null}
                titulo="¿Eliminar esta pregunta?"
                textoConfirmar="Eliminar pregunta"
                onConfirmar={() => {
                    if (preguntaAEliminar === null) return;
                    setPreguntas((lista) => lista.filter((_, indice) => indice !== preguntaAEliminar));
                    setPreguntaAEliminar(null);
                }}
                onCancelar={() => setPreguntaAEliminar(null)}
            >
                La pregunta se quitará de la lista. Los cambios se aplicarán al guardar.
            </ConfirmDialog>

            <ConfirmDialog
                abierto={pidiendoAviso}
                titulo="Corregir preguntas publicadas"
                textoConfirmar="Confirmar corrección"
                procesando={ocupado}
                onConfirmar={() => (aviso.trim().length < MOTIVO_MINIMO ? setIntento(true) : void guardar(aviso))}
                onCancelar={() => {
                    setPidiendoAviso(false);
                    setIntento(false);
                }}
            >
                <p>La evaluación ya está publicada. Los estudiantes verán el aviso «Se modificaron las preguntas» con el motivo y la corrección quedará registrada.</p>
                <CampoMotivo valor={aviso} onCambio={setAviso} mostrarError={intento} />
            </ConfirmDialog>
        </div>
    );
}
