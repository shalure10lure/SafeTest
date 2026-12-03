'use client';

import { FORM_INPUT } from '@/components/ui/form-styles';
import type { Periodo } from '@/features/periodos/types';
import { cn } from '@/lib/utils';

import type { DatosPeriodo } from '../types';
import { calcularFechaFin, TIPOS_PERIODO, type TipoPeriodo } from '../utils';

interface PasoPeriodoProps {
    datos: DatosPeriodo;
    errores: Record<string, string>;
    onCambiar: (cambio: Partial<DatosPeriodo>) => void;
    /** Periodos que el docente ya tiene: sirven de punto de partida. */
    periodosExistentes?: Periodo[];
    /** Periodo elegido como base (o null si empieza de cero). */
    baseId?: number | null;
    onElegirBase?: (periodo: Periodo | null) => void;
}

const INPUT = FORM_INPUT;
const ETIQUETA = 'mb-1.5 block text-sm font-medium text-foreground';
const ERROR = 'mt-1.5 text-xs text-red-600 dark:text-red-400';
const AYUDA = 'mt-1.5 text-xs text-muted-foreground';

/** «2027-06-30» -> «30/06/2027» para mostrarlo en texto. */
function formatoFecha(iso: string): string {
    const [anio, mes, dia] = iso.split('-');
    return anio && mes && dia ? `${dia}/${mes}/${anio}` : iso;
}

/** Paso 1: gestión, duración, pruebas y fechas (el fin se calcula solo). */
export default function PasoPeriodo({
    datos,
    errores,
    onCambiar,
    periodosExistentes = [],
    baseId = null,
    onElegirBase,
}: PasoPeriodoProps) {
    const tipo: TipoPeriodo = datos.tipo ?? 'semestre';
    const calculaFin = tipo !== 'personalizado';

    function elegirTipo(nuevo: TipoPeriodo) {
        const fechaFin =
            nuevo !== 'personalizado' && datos.fechaInicio
                ? calcularFechaFin(datos.fechaInicio, nuevo)
                : datos.fechaFin;
        onCambiar({ tipo: nuevo, fechaFin });
    }

    function cambiarInicio(valor: string) {
        onCambiar({
            fechaInicio: valor,
            ...(calculaFin ? { fechaFin: calcularFechaFin(valor, tipo) } : {}),
        });
    }

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-base font-semibold text-foreground">Datos del periodo</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">
                    El periodo quedará asociado únicamente a tu cuenta.
                </p>
            </div>

            {periodosExistentes.length > 0 && onElegirBase && (
                <div className="rounded-lg border border-border bg-muted/40 p-4">
                    <label htmlFor="asistente-base" className={ETIQUETA}>
                        Partir de un periodo que ya tengo{' '}
                        <span className="font-normal text-muted-foreground">(opcional)</span>
                    </label>
                    <select
                        id="asistente-base"
                        className={INPUT}
                        value={baseId ?? ''}
                        onChange={(e) => {
                            const elegido =
                                periodosExistentes.find(
                                    (p) => p.semestre_id === Number(e.target.value),
                                ) ?? null;
                            onElegirBase(elegido);
                        }}
                    >
                        <option value="">Empezar desde cero</option>
                        {periodosExistentes.map((periodo) => (
                            <option key={periodo.semestre_id} value={periodo.semestre_id}>
                                {periodo.gestion}
                                {periodo.fecha_inicio && periodo.fecha_fin
                                    ? ` · ${formatoFecha(periodo.fecha_inicio)} → ${formatoFecha(periodo.fecha_fin)}`
                                    : ''}
                            </option>
                        ))}
                    </select>
                    <p className={AYUDA}>
                        Copia sus fechas, el número de pruebas y sus materias. Solo tienes que
                        ponerle un nombre de gestión nuevo.
                    </p>
                </div>
            )}

            <div className="grid gap-5 @min-[480px]:grid-cols-3">
                <div className="@min-[480px]:col-span-2">
                    <label htmlFor="asistente-gestion" className={ETIQUETA}>
                        Gestión
                    </label>
                    <input
                        id="asistente-gestion"
                        className={INPUT}
                        placeholder="Ej. 2027-I"
                        value={datos.gestion}
                        onChange={(e) => onCambiar({ gestion: e.target.value })}
                        aria-invalid={!!errores.gestion}
                    />
                    {errores.gestion && <p className={ERROR}>{errores.gestion}</p>}
                </div>

                <div>
                    <label htmlFor="asistente-pruebas" className={ETIQUETA}>
                        N.° de pruebas
                    </label>
                    <input
                        id="asistente-pruebas"
                        type="number"
                        min={1}
                        className={INPUT}
                        value={datos.nroPruebas}
                        onChange={(e) => onCambiar({ nroPruebas: e.target.value })}
                        aria-invalid={!!errores.nroPruebas}
                    />
                    {errores.nroPruebas && <p className={ERROR}>{errores.nroPruebas}</p>}
                </div>
            </div>

            <fieldset>
                <legend className={ETIQUETA}>Duración del periodo</legend>
                <div className="grid grid-cols-2 gap-2 @min-[560px]:grid-cols-5">
                    {TIPOS_PERIODO.map((opcion) => {
                        const activo = opcion.valor === tipo;
                        return (
                            <button
                                key={opcion.valor}
                                type="button"
                                aria-pressed={activo}
                                onClick={() => elegirTipo(opcion.valor)}
                                className={cn(
                                    'flex min-h-14 flex-col items-center justify-center rounded-lg border px-2 py-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                                    activo
                                        ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/40'
                                        : 'border-border bg-card text-foreground hover:bg-muted',
                                )}
                            >
                                <span className="text-sm font-semibold">{opcion.etiqueta}</span>
                                <span className="text-[11px] text-muted-foreground">
                                    {opcion.detalle}
                                </span>
                            </button>
                        );
                    })}
                </div>
            </fieldset>

            <div className="grid gap-5 @min-[440px]:grid-cols-2">
                <div>
                    <label htmlFor="asistente-inicio" className={ETIQUETA}>
                        Fecha de inicio
                    </label>
                    <input
                        id="asistente-inicio"
                        type="date"
                        className={INPUT}
                        value={datos.fechaInicio}
                        onChange={(e) => cambiarInicio(e.target.value)}
                        aria-invalid={!!errores.fechaInicio}
                    />
                    {errores.fechaInicio && <p className={ERROR}>{errores.fechaInicio}</p>}
                </div>

                <div>
                    <label htmlFor="asistente-fin" className={ETIQUETA}>
                        Fecha de finalización
                    </label>
                    <input
                        id="asistente-fin"
                        type="date"
                        className={INPUT}
                        value={datos.fechaFin}
                        min={datos.fechaInicio || undefined}
                        onChange={(e) => onCambiar({ fechaFin: e.target.value, tipo: 'personalizado' })}
                        aria-invalid={!!errores.fechaFin}
                    />
                    {errores.fechaFin ? (
                        <p className={ERROR}>{errores.fechaFin}</p>
                    ) : (
                        calculaFin && (
                            <p className={AYUDA}>Se calcula sola según la duración elegida.</p>
                        )
                    )}
                </div>
            </div>
        </div>
    );
}
