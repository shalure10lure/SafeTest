'use client';

import { useState } from 'react';

import { Card } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_INPUT, FORM_SECONDARY } from '@/components/ui/form-styles';

import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import { useAccion } from '../useAccion';

interface Props {
    evaluacionId: number;
    lleno: boolean;
    existentes: string[];
    puedeGenerar: boolean;
    onAgregar: (enunciado: string) => void;
}

export const MIN_CANTIDAD_PREGUNTAS_IA = 1;
export const MAX_CANTIDAD_PREGUNTAS_IA = 5;
const MAX_PREGUNTAS_EVALUACION = 50;

export function normalizarEnunciadoPregunta(enunciado: string): string {
    return enunciado.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
}

function indicesAceptables(
    propuestas: { enunciado: string; sin_evidencia: boolean }[],
    existentes: string[],
): number[] {
    const claves = new Set(existentes.map(normalizarEnunciadoPregunta).filter(Boolean));
    const limite = Math.max(0, MAX_PREGUNTAS_EVALUACION - existentes.length);
    const indices: number[] = [];

    for (const [indice, propuesta] of propuestas.entries()) {
        const clave = normalizarEnunciadoPregunta(propuesta.enunciado);
        if (!clave || claves.has(clave) || indices.length >= limite) continue;
        claves.add(clave);
        indices.push(indice);
    }

    return indices;
}

export default function PropuestasPreguntas({
    evaluacionId,
    lleno,
    existentes,
    puedeGenerar,
    onAgregar,
}: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [propuestas, setPropuestas] = useState<{ enunciado: string; sin_evidencia: boolean }[]>([]);
    const [banco, setBanco] = useState<{ id: number; enunciado: string }[] | null>(null);
    const [buscar, setBuscar] = useState('');
    const [cantidad, setCantidad] = useState('3');
    const [errorCantidad, setErrorCantidad] = useState('');
    const [confirmarTodas, setConfirmarTodas] = useState(false);

    const cantidadSolicitada = Number(cantidad);
    const cantidadValida =
        Number.isInteger(cantidadSolicitada) &&
        cantidadSolicitada >= MIN_CANTIDAD_PREGUNTAS_IA &&
        cantidadSolicitada <= MAX_CANTIDAD_PREGUNTAS_IA;
    const aceptables = indicesAceptables(propuestas, existentes);

    const generar = async () => {
        setErrorCantidad('');
        if (!cantidadValida) {
            setErrorCantidad(`Indica una cantidad entera entre ${MIN_CANTIDAD_PREGUNTAS_IA} y ${MAX_CANTIDAD_PREGUNTAS_IA}.`);
            return;
        }
        if (!puedeGenerar) return;

        const nuevas = await ejecutar(
            () => servicio.generarPreguntas(evaluacionId, cantidadSolicitada),
            'No se pudieron generar preguntas',
            'Revisa las propuestas antes de aceptarlas.',
        );
        if (!nuevas) return;
        setPropuestas((actuales) => [...actuales, ...nuevas]);
    };
    const consultar = async () => {
        const lista = await ejecutar(() => servicio.bancoPreguntas(evaluacionId, buscar), 'No se pudo consultar el banco', 'Banco consultado.');
        if (lista) setBanco(lista);
    };
    const quitar = (indice: number) => setPropuestas((l) => l.filter((_, i) => i !== indice));
    const aceptarTodas = () => {
        const indices = indicesAceptables(propuestas, existentes);
        const aceptadas = new Set(indices);
        for (const indice of indices) onAgregar(propuestas[indice].enunciado);
        setPropuestas((actuales) => actuales.filter((_, indice) => !aceptadas.has(indice)));
        setConfirmarTodas(false);
    };

    return (
        <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
                <label className="text-sm font-medium">
                    Cantidad de preguntas
                    <input
                        type="number"
                        className={`${FORM_INPUT} mt-1 w-32`}
                        min={MIN_CANTIDAD_PREGUNTAS_IA}
                        max={MAX_CANTIDAD_PREGUNTAS_IA}
                        step={1}
                        value={cantidad}
                        aria-label="Cantidad de preguntas"
                        aria-invalid={!cantidadValida}
                        aria-describedby="ayuda-cantidad-preguntas"
                        onChange={(evento) => {
                            setCantidad(evento.target.value);
                            setErrorCantidad('');
                        }}
                    />
                    <span id="ayuda-cantidad-preguntas" className="block text-xs font-normal text-muted-foreground">
                        Entre {MIN_CANTIDAD_PREGUNTAS_IA} y {MAX_CANTIDAD_PREGUNTAS_IA}.
                    </span>
                </label>
                <button
                    type="button"
                    className={FORM_SECONDARY}
                    disabled={ocupado || !puedeGenerar || !cantidadValida}
                    onClick={() => void generar()}
                >
                    {ocupado ? 'Procesando…' : 'Generar preguntas con IA'}
                </button>
                <span className="text-xs text-muted-foreground">
                    {puedeGenerar
                        ? 'Usa las instrucciones y la rúbrica confirmadas por el servidor.'
                        : 'Guarda las instrucciones y la rúbrica antes de generar preguntas.'}
                </span>
            </div>
            {errorCantidad && <p role="alert" className="text-sm text-destructive">{errorCantidad}</p>}
            {propuestas.map((p, i) => (
                <div key={i} className="space-y-2 rounded-lg border border-dashed border-border p-3">
                    {p.sin_evidencia && <p className="text-xs text-destructive">Sin respaldo claro en el material: revísala.</p>}
                    <textarea
                        className={`${FORM_INPUT} min-h-20`}
                        maxLength={4000}
                        aria-label={`Propuesta ${i + 1}`}
                        value={p.enunciado}
                        onChange={(e) => setPropuestas((l) => l.map((x, j) => (j === i ? { ...x, enunciado: e.target.value } : x)))}
                    />
                    <div className="flex gap-2">
                        <button
                            type="button"
                            className={FORM_SECONDARY}
                            disabled={lleno || !p.enunciado.trim() || existentes.some(
                                (enunciado) =>
                                    normalizarEnunciadoPregunta(enunciado) ===
                                    normalizarEnunciadoPregunta(p.enunciado),
                            )}
                            onClick={() => { onAgregar(p.enunciado); quitar(i); }}
                        >
                            Aceptar
                        </button>
                        <button type="button" className={FORM_SECONDARY} onClick={() => quitar(i)}>Eliminar</button>
                    </div>
                </div>
            ))}
            {propuestas.length > 0 && (
                <button
                    type="button"
                    className={FORM_SECONDARY}
                    disabled={ocupado || aceptables.length === 0}
                    onClick={() => setConfirmarTodas(true)}
                >
                    Aceptar todas las preguntas ({aceptables.length})
                </button>
            )}
            {propuestas.some((p) =>
                existentes.some(
                    (enunciado) =>
                        normalizarEnunciadoPregunta(enunciado) ===
                        normalizarEnunciadoPregunta(p.enunciado),
                ),
            ) && <p className="text-xs text-muted-foreground">Las propuestas iguales a preguntas ya existentes no se pueden aceptar.</p>}
            <div className="flex flex-wrap gap-2">
                <input className={`${FORM_INPUT} flex-1`} value={buscar} placeholder="Buscar en el banco" aria-label="Buscar en el banco" onChange={(e) => setBuscar(e.target.value)} />
                <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => void consultar()}>Ver banco</button>
            </div>
            {banco?.length === 0 && <p className="text-sm text-muted-foreground">No hay preguntas abiertas compatibles en esta materia.</p>}
            <ul className="max-h-72 space-y-2 overflow-y-auto">
                {banco?.map((q) => (
                    <li key={q.id} className="flex items-start justify-between gap-2 text-sm">
                        <span className="whitespace-pre-line">{q.enunciado}</span>
                        <button
                            type="button"
                            className={FORM_SECONDARY}
                            disabled={
                                lleno ||
                                existentes.some(
                                    (enunciado) =>
                                        normalizarEnunciadoPregunta(enunciado) ===
                                        normalizarEnunciadoPregunta(q.enunciado),
                                )
                            }
                            onClick={() => { onAgregar(q.enunciado); setBanco((l) => l?.filter((x) => x.id !== q.id) ?? null); }}
                        >
                            Agregar
                        </button>
                    </li>
                ))}
            </ul>
            <ConfirmDialog
                abierto={confirmarTodas}
                titulo="Aceptar todas las preguntas"
                textoConfirmar={`Aceptar ${aceptables.length} preguntas`}
                onConfirmar={aceptarTodas}
                onCancelar={() => setConfirmarTodas(false)}
            >
                <p>
                    Se agregarán {aceptables.length} de {propuestas.length} propuestas únicas a la lista. Las preguntas repetidas o que superen el máximo
                    permanecerán como propuestas. Después guarda la lista para que los cambios se confirmen en el servidor.
                </p>
            </ConfirmDialog>
        </Card>
    );
}
