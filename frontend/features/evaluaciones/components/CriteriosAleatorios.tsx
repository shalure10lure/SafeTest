import { Minus, Plus, X } from 'lucide-react';

import { ETIQUETAS_DIFICULTAD } from '@/features/iageneracion/etiquetas';
import type { DificultadPregunta } from '@/features/preguntas/types';

import type { TemaBanco } from '../types';

export interface FilaCriterio {
    /** Identificador local de la fila (solo para React). */
    clave: number;
    tema_id: number | null;
    dificultad: DificultadPregunta | null;
    cantidad: number;
}

/** Preguntas disponibles por tema y nivel de dificultad. */
export type DisponiblesPorDificultad = Record<
    number,
    Partial<Record<DificultadPregunta, number>>
>;

const DIFICULTADES: DificultadPregunta[] = ['facil', 'media', 'dificil'];

interface CriteriosAleatoriosProps {
    filas: FilaCriterio[];
    temas: TemaBanco[];
    disponiblesPorDificultad: DisponiblesPorDificultad;
    materiaNombre: string;
    /** Preguntas de la materia en el banco. */
    totalMateria: number;
    cargando: boolean;
    error: string;
    onCambiarTema: (clave: number, temaId: number | null) => void;
    onCambiarDificultad: (
        clave: number,
        dificultad: DificultadPregunta | null,
    ) => void;
    onCambiarCantidad: (clave: number, cantidad: number) => void;
    onAgregar: () => void;
    onQuitar: (clave: number) => void;
}

const COLUMNAS =
    'grid grid-cols-[1.5rem_minmax(0,1fr)_7.5rem_7rem_1.5rem] items-center gap-2 sm:gap-3';

export default function CriteriosAleatorios({
    filas,
    temas,
    disponiblesPorDificultad,
    materiaNombre,
    totalMateria,
    cargando,
    error,
    onCambiarTema,
    onCambiarDificultad,
    onCambiarCantidad,
    onAgregar,
    onQuitar,
}: CriteriosAleatoriosProps) {
    const total = filas.reduce(
        (suma, fila) => suma + (fila.tema_id === null ? 0 : fila.cantidad),
        0,
    );

    const temasConPreguntas = temas.filter((tema) => tema.disponibles > 0);
    const puedeAgregar = filas.length < temasConPreguntas.length;

    return (
        <section
            aria-label="Criterios por tema"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-5 shadow-sm"
        >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Criterios por tema
                </h3>
                <p className="text-[11px] text-slate-400">
                    {totalMateria} {totalMateria === 1 ? 'pregunta' : 'preguntas'} de{' '}
                    {materiaNombre} en tu banco
                </p>
            </div>

            {cargando ? (
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">Cargando temas...</p>
            ) : error ? (
                <p className="mt-4 text-sm text-red-600 dark:text-red-400" role="alert">
                    {error}
                </p>
            ) : temasConPreguntas.length === 0 ? (
                <p className="mt-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-800 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    Esta materia aún no tiene temas con preguntas en tu banco.
                </p>
            ) : (
                <>
                    <div className="mt-4 space-y-2">
                        <div className={COLUMNAS} aria-hidden="true">
                            <span />
                            <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                Tema
                            </span>
                            <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                Dificultad
                            </span>
                            <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                                Cantidad
                            </span>
                            <span />
                        </div>

                        {filas.map((fila, indice) => {
                            const tema = temas.find((item) => item.tema_id === fila.tema_id);
                            const conteos =
                                fila.tema_id === null
                                    ? {}
                                    : (disponiblesPorDificultad[fila.tema_id] ?? {});
                            const maximo = fila.dificultad
                                ? (conteos[fila.dificultad] ?? 0)
                                : 0;

                            return (
                                <div key={fila.clave} className={COLUMNAS}>
                                    <span className="flex size-6 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/50 text-[11px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                                        {indice + 1}
                                    </span>

                                    <select
                                        value={fila.tema_id ?? ''}
                                        onChange={(e) =>
                                            onCambiarTema(fila.clave, Number(e.target.value) || null)
                                        }
                                        aria-label={`Tema del criterio ${indice + 1}`}
                                        className="h-10 min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                                    >
                                        <option value="">Selecciona un tema</option>
                                        {temas.map((opcion) => {
                                            const usadoEnOtra = filas.some(
                                                (otra) =>
                                                    otra.clave !== fila.clave &&
                                                    otra.tema_id === opcion.tema_id,
                                            );

                                            return (
                                                <option
                                                    key={opcion.tema_id}
                                                    value={opcion.tema_id}
                                                    disabled={usadoEnOtra || opcion.disponibles === 0}
                                                >
                                                    {opcion.nombre_tema} ({opcion.disponibles}{' '}
                                                    {opcion.disponibles === 1
                                                        ? 'disponible'
                                                        : 'disponibles'}
                                                    )
                                                </option>
                                            );
                                        })}
                                    </select>

                                    <select
                                        value={fila.dificultad ?? ''}
                                        onChange={(e) =>
                                            onCambiarDificultad(
                                                fila.clave,
                                                (e.target.value || null) as
                                                    | DificultadPregunta
                                                    | null,
                                            )
                                        }
                                        disabled={fila.tema_id === null}
                                        aria-label={`Dificultad del criterio ${indice + 1}`}
                                        className="h-10 min-w-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-2 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        <option value="">Nivel</option>
                                        {DIFICULTADES.map((dificultad) => {
                                            const disponibles = conteos[dificultad] ?? 0;

                                            return (
                                                <option
                                                    key={dificultad}
                                                    value={dificultad}
                                                    disabled={disponibles === 0}
                                                >
                                                    {ETIQUETAS_DIFICULTAD[dificultad]} (
                                                    {disponibles})
                                                </option>
                                            );
                                        })}
                                    </select>

                                    <div
                                        role="group"
                                        aria-label={`Cantidad del criterio ${indice + 1}`}
                                        className="flex h-10 items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 bg-card"
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                onCambiarCantidad(fila.clave, fila.cantidad - 1)
                                            }
                                            disabled={fila.cantidad <= 1 || maximo === 0}
                                            aria-label="Disminuir cantidad"
                                            className="flex h-full w-8 items-center justify-center rounded-l-lg text-slate-500 dark:text-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            <Minus className="size-3.5" aria-hidden="true" />
                                        </button>

                                        <span
                                            className="text-sm text-slate-900 dark:text-slate-100 tabular-nums"
                                            aria-live="polite"
                                        >
                                            {fila.cantidad}
                                        </span>

                                        <button
                                            type="button"
                                            onClick={() =>
                                                onCambiarCantidad(fila.clave, fila.cantidad + 1)
                                            }
                                            disabled={maximo === 0 || fila.cantidad >= maximo}
                                            aria-label="Aumentar cantidad"
                                            className="flex h-full w-8 items-center justify-center rounded-r-lg text-slate-500 dark:text-slate-400 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            <Plus className="size-3.5" aria-hidden="true" />
                                        </button>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => onQuitar(fila.clave)}
                                        disabled={filas.length === 1}
                                        aria-label={`Quitar el criterio ${indice + 1}`}
                                        className="flex size-6 items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-30"
                                    >
                                        <X className="size-4" aria-hidden="true" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>

                    <button
                        type="button"
                        onClick={onAgregar}
                        disabled={!puedeAgregar}
                        className="mt-3 text-xs font-medium text-blue-700 dark:text-blue-300 hover:text-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        + Agregar otro tema
                    </button>

                    <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 px-4 py-3">
                        <p className="text-xs text-blue-800 dark:text-blue-100">
                            SafeTest seleccionará preguntas del mismo nivel de
                            dificultad según estos criterios.
                        </p>
                        <p
                            className="shrink-0 text-sm font-semibold text-blue-700 dark:text-blue-300 tabular-nums"
                            aria-live="polite"
                        >
                            {total} {total === 1 ? 'pregunta' : 'preguntas'}
                        </p>
                    </div>
                </>
            )}
        </section>
    );
}
