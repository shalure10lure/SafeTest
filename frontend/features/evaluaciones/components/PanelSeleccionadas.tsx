import { useState } from 'react';
import { X } from 'lucide-react';

import { cn } from '@/lib/utils';

import {
    formatearPuntos,
    parsearPuntaje,
    puntajesIguales,
    sumarPuntos,
} from '../formato';
import { infoTipoPregunta } from '../tipos-pregunta';
import type { PreguntaSeleccionada } from '../types';

/** Peso editable de un inciso dentro del puntaje de su pregunta. */
export interface IncisoSeleccionado {
    letra: string;
    /** Texto editable del peso del inciso en la escala de la evaluación. */
    puntaje: string;
}

export interface ItemSeleccionado {
    id: number;
    /** `undefined` si la pregunta aún no se ha cargado en esta sesión. */
    pregunta?: PreguntaSeleccionada;
    /** Texto editable del puntaje propio de la pregunta en la evaluación. */
    puntaje: string;
    /** Desglose editable; solo para preguntas con más de un inciso. */
    incisos?: IncisoSeleccionado[];
}

interface PanelSeleccionadasProps {
    items: ItemSeleccionado[];
    onQuitar: (id: number) => void;
    onCambiarPuntaje: (id: number, puntaje: string) => void;
    onCambiarInciso?: (id: number, letra: string, puntaje: string) => void;
    /** Reparte el total configurado (o la suma actual) en partes iguales. */
    onRepartirIgual?: () => void;
    /** Reparte un total objetivo de forma proporcional a los puntajes actuales. */
    onRepartirProporcional?: (total: number) => void;
    /** Puntaje total configurado en el paso 3; `null` si aún no se define. */
    puntajeTotal?: number | null;
}

export default function PanelSeleccionadas({
    items,
    onQuitar,
    onCambiarPuntaje,
    onCambiarInciso,
    onRepartirIgual,
    onRepartirProporcional,
    puntajeTotal = null,
}: PanelSeleccionadasProps) {
    const [totalObjetivo, setTotalObjetivo] = useState(
        puntajeTotal === null ? '' : formatearPuntos(puntajeTotal),
    );
    const totalObjetivoNumero = parsearPuntaje(totalObjetivo);

    const puntajes = items.map((item) => parsearPuntaje(item.puntaje));
    const hayPuntajesInvalidos = puntajes.some((puntaje) => puntaje === null);
    const suma = hayPuntajesInvalidos
        ? null
        : sumarPuntos(
              puntajes.filter(
                  (puntaje): puntaje is number => puntaje !== null,
              ),
          );
    const excedeTotal =
        suma !== null && puntajeTotal !== null && suma > puntajeTotal;
    const coincideTotal =
        suma !== null &&
        puntajeTotal !== null &&
        puntajesIguales(suma, puntajeTotal);
    const faltanPuntos =
        suma !== null &&
        puntajeTotal !== null &&
        !excedeTotal &&
        !coincideTotal;

    const hayIncisosInvalidos = items.some((item) => {
        const incisos = item.incisos ?? [];

        return incisos.length > 1 && desgloseInvalido(incisos, item.puntaje);
    });

    return (
        <aside
            aria-label="Preguntas seleccionadas"
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card shadow-sm lg:sticky lg:top-4 lg:self-start"
        >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Preguntas seleccionadas
                </h3>
                <span className="flex size-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-semibold text-white tabular-nums">
                    {items.length}
                </span>
            </div>

            {items.length === 0 ? (
                <div className="px-4 py-8 text-center">
                    <p className="text-sm text-slate-400">Ninguna pregunta seleccionada.</p>
                    <p className="mt-1 text-[11px] text-slate-400">
                        Quitar una pregunta no la elimina del banco.
                    </p>
                </div>
            ) : (
                <>
                    <ol className="divide-y divide-slate-100">
                        {items.map((item, indice) => {
                            const tipo = item.pregunta
                                ? infoTipoPregunta(item.pregunta.tipo_respuesta)
                                : null;
                            const puntajeInvalido =
                                parsearPuntaje(item.puntaje) === null;
                            const idError = `puntaje-pregunta-${item.id}-error`;
                            const incisos = item.incisos ?? [];
                            const muestraIncisos =
                                incisos.length > 1 && onCambiarInciso;
                            const sumaIncisos = sumarIncisos(incisos);
                            const desgloseNoCuadra =
                                incisos.length > 1 &&
                                (sumaIncisos === null ||
                                    puntajesIguales(
                                        sumaIncisos,
                                        parsearPuntaje(item.puntaje) ?? -1,
                                    ) === false);

                            return (
                                <li key={item.id} className="flex items-start gap-2.5 px-4 py-3">
                                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900/50 text-[10px] font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                                        {indice + 1}
                                    </span>

                                    <div className="min-w-0 flex-1">
                                        <p className="line-clamp-2 text-xs text-slate-900 dark:text-slate-100">
                                            {item.pregunta?.enunciado ?? `Pregunta #${item.id}`}
                                        </p>
                                        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[10px] text-slate-400">
                                            {tipo && <span>{tipo.label}</span>}
                                            {item.pregunta?.activo === false && (
                                                <span className="rounded-full bg-amber-100 dark:bg-amber-900/50 px-1.5 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                                                    Inactiva
                                                </span>
                                            )}
                                        </div>

                                        <div className="mt-1.5 flex items-center gap-1.5">
                                            <label
                                                htmlFor={`puntaje-pregunta-${item.id}`}
                                                className="text-[10px] font-medium text-slate-500 dark:text-slate-400"
                                            >
                                                Puntaje
                                            </label>
                                            <input
                                                id={`puntaje-pregunta-${item.id}`}
                                                type="text"
                                                inputMode="decimal"
                                                value={item.puntaje}
                                                onChange={(event) =>
                                                    onCambiarPuntaje(
                                                        item.id,
                                                        event.target.value,
                                                    )
                                                }
                                                aria-invalid={puntajeInvalido}
                                                aria-describedby={
                                                    puntajeInvalido ? idError : undefined
                                                }
                                                className={cn(
                                                    'h-7 w-16 rounded-md border bg-card px-1.5 text-right text-xs text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600',
                                                    puntajeInvalido
                                                        ? 'border-red-400'
                                                        : 'border-slate-200 dark:border-slate-800',
                                                )}
                                            />
                                            <span className="text-[10px] text-slate-400">
                                                pts
                                            </span>
                                        </div>

                                        {puntajeInvalido && (
                                            <p
                                                id={idError}
                                                className="mt-1 text-[10px] text-red-600 dark:text-red-400"
                                            >
                                                Puntaje inválido: debe ser mayor que cero y
                                                tener como máximo 2 decimales.
                                            </p>
                                        )}

                                        {muestraIncisos && (
                                            <div className="mt-2 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-2">
                                                <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                                    Puntaje por inciso
                                                </p>
                                                <ul className="mt-1 space-y-1">
                                                    {incisos.map((inciso) => {
                                                        const incisoInvalido =
                                                            parsearPuntaje(
                                                                inciso.puntaje,
                                                            ) === null;

                                                        return (
                                                            <li
                                                                key={inciso.letra}
                                                                className="flex items-center gap-1.5"
                                                            >
                                                                <label
                                                                    htmlFor={`puntaje-inciso-${item.id}-${inciso.letra}`}
                                                                    className="min-w-0 flex-1 truncate text-[10px] text-slate-500 dark:text-slate-400"
                                                                >
                                                                    Inciso {inciso.letra}
                                                                </label>
                                                                <input
                                                                    id={`puntaje-inciso-${item.id}-${inciso.letra}`}
                                                                    aria-label={`Puntaje del inciso ${inciso.letra} de la pregunta ${indice + 1}`}
                                                                    type="text"
                                                                    inputMode="decimal"
                                                                    value={inciso.puntaje}
                                                                    onChange={(event) =>
                                                                        onCambiarInciso?.(
                                                                            item.id,
                                                                            inciso.letra,
                                                                            event.target.value,
                                                                        )
                                                                    }
                                                                    aria-invalid={incisoInvalido}
                                                                    className={cn(
                                                                        'h-6 w-14 rounded border bg-card px-1.5 text-right text-[11px] text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600',
                                                                        incisoInvalido
                                                                            ? 'border-red-400'
                                                                            : 'border-slate-200 dark:border-slate-800',
                                                                    )}
                                                                />
                                                                <span className="text-[10px] text-slate-400">
                                                                    pts
                                                                </span>
                                                            </li>
                                                        );
                                                    })}
                                                </ul>

                                                {desgloseNoCuadra && (
                                                    <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">
                                                        {sumaIncisos === null
                                                            ? 'Cada inciso debe tener un puntaje válido.'
                                                            : `La suma de los incisos (${formatearPuntos(sumaIncisos)}) debe coincidir con el puntaje de la pregunta (${item.puntaje}).`}
                                                    </p>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => onQuitar(item.id)}
                                        aria-label={`Quitar la pregunta ${indice + 1}`}
                                        className="rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-600"
                                    >
                                        <X className="size-3.5" aria-hidden="true" />
                                    </button>
                                </li>
                            );
                        })}
                    </ol>

                    {(onRepartirIgual || onRepartirProporcional) && (
                        <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 px-4 py-3">
                            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                Distribuir puntajes
                            </p>

                            {onRepartirIgual && (
                                <button
                                    type="button"
                                    onClick={onRepartirIgual}
                                    className="h-7 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-card px-2 text-[11px] font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-100 dark:hover:bg-slate-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                                >
                                    Repartir en partes iguales
                                </button>
                            )}

                            {onRepartirProporcional && (
                                <div className="flex items-end gap-2">
                                    <label className="min-w-0 flex-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                                        Total objetivo
                                        <input
                                            aria-label="Total objetivo"
                                            type="text"
                                            inputMode="decimal"
                                            value={totalObjetivo}
                                            onChange={(event) =>
                                                setTotalObjetivo(event.target.value)
                                            }
                                            placeholder="Ej. 20"
                                            className="mt-0.5 h-7 w-full rounded-md border border-slate-200 dark:border-slate-800 bg-card px-1.5 text-right text-xs text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                                        />
                                    </label>
                                    <button
                                        type="button"
                                        disabled={totalObjetivoNumero === null}
                                        onClick={() =>
                                            totalObjetivoNumero !== null &&
                                            onRepartirProporcional(
                                                totalObjetivoNumero,
                                            )
                                        }
                                        className="h-7 rounded-md bg-slate-900 dark:bg-slate-100 px-2 text-[11px] font-medium text-white dark:text-slate-900 transition-colors hover:bg-slate-700 dark:hover:bg-slate-300 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
                                    >
                                        Repartir proporcional
                                    </button>
                                </div>
                            )}

                            {totalObjetivo !== '' && totalObjetivoNumero === null && (
                                <p className="text-[10px] text-red-600 dark:text-red-400">
                                    El total objetivo debe ser mayor que cero y tener
                                    como máximo 2 decimales.
                                </p>
                            )}
                        </div>
                    )}

                    <div className="space-y-1 border-t border-slate-200 dark:border-slate-800 px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400">
                        <p>
                            {items.length} {items.length === 1 ? 'pregunta' : 'preguntas'} ·{' '}
                            Puntaje total:{' '}
                            <span
                                className={cn(
                                    'font-medium tabular-nums',
                                    excedeTotal ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-300',
                                )}
                            >
                                {suma === null
                                    ? '—'
                                    : `${formatearPuntos(suma)} pts`}
                            </span>
                            {puntajeTotal !== null && (
                                <span className="text-slate-400">
                                    {' '}
                                    / {formatearPuntos(puntajeTotal)} pts
                                </span>
                            )}
                        </p>

                        {puntajeTotal === null ? (
                            <p className="text-slate-400">
                                Define el puntaje total en el paso 3 para validar la
                                suma.
                            </p>
                        ) : (
                            <>
                                {coincideTotal && (
                                    <p
                                        role="status"
                                        className="font-medium text-emerald-600 dark:text-emerald-400"
                                    >
                                        La suma coincide con el puntaje total configurado.
                                    </p>
                                )}
                                {faltanPuntos && suma !== null && (
                                    <p role="status" className="text-amber-600 dark:text-amber-400">
                                        {`Faltan ${formatearPuntos(puntajeTotal - suma)} puntos para llegar al total configurado.`}
                                    </p>
                                )}
                                {excedeTotal && suma !== null && (
                                    <p role="alert" className="font-medium text-red-600 dark:text-red-400">
                                        {`La suma de los puntajes (${formatearPuntos(suma)}) supera el puntaje total configurado (${formatearPuntos(puntajeTotal)}).`}
                                    </p>
                                )}
                            </>
                        )}

                        {hayPuntajesInvalidos && (
                            <p role="alert" className="font-medium text-red-600 dark:text-red-400">
                                Corrige los puntajes marcados en rojo antes de continuar.
                            </p>
                        )}

                        {hayIncisosInvalidos && (
                            <p role="alert" className="font-medium text-red-600 dark:text-red-400">
                                Revisa el desglose por inciso: la suma debe coincidir
                                con el puntaje de cada pregunta.
                            </p>
                        )}
                    </div>
                </>
            )}
        </aside>
    );
}

/** Suma de los incisos, o `null` si alguno no tiene un puntaje válido. */
function sumarIncisos(incisos: IncisoSeleccionado[]): number | null {
    const valores = incisos.map((inciso) => parsearPuntaje(inciso.puntaje));

    if (valores.some((valor) => valor === null)) return null;

    return sumarPuntos(
        valores.filter((valor): valor is number => valor !== null),
    );
}

/** `true` si el desglose no suma exactamente el puntaje de la pregunta. */
function desgloseInvalido(
    incisos: IncisoSeleccionado[],
    puntajePregunta: string,
): boolean {
    const suma = sumarIncisos(incisos);
    const total = parsearPuntaje(puntajePregunta);

    return suma === null || total === null || !puntajesIguales(suma, total);
}
