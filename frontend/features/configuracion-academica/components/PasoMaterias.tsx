'use client';

import { FORM_INPUT, FORM_SECONDARY, FORM_PRIMARY } from '@/components/ui/form-styles';
import { useState } from 'react';
import { ClipboardPaste, Copy, Plus, Trash2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import type { Materia } from '@/features/materias/types';
import { filaNueva } from '../hooks/useAsistentePeriodo';
import type { ErroresFilas, FilaMateriaNueva } from '../types';
import { parsearListaMaterias, sugerirCodigo } from '../utils';

interface PasoMateriasProps {
    /** Materias del docente que están activas. */
    materiasExistentes: Materia[];
    cargando: boolean;
    errorCarga: string | null;
    /** Materias del periodo anterior, para el botón "Copiar". */
    materiasPeriodoAnterior: Materia[];
    nombrePeriodoAnterior: string | null;
    materiaIds: number[];
    onCambiarIds: (ids: number[]) => void;
    nuevas: FilaMateriaNueva[];
    onCambiarNuevas: (filas: FilaMateriaNueva[]) => void;
    /** Errores por fila (los locales y los que devolvió el servidor). */
    errores: ErroresFilas;
    errorGeneral: string | null;
}

const INPUT = FORM_INPUT;
const BOTON_SECUNDARIO = FORM_SECONDARY;

/** Paso 2: elegir materias existentes y/o crear varias materias nuevas. */
export default function PasoMaterias({
    materiasExistentes,
    cargando,
    errorCarga,
    materiasPeriodoAnterior,
    nombrePeriodoAnterior,
    materiaIds,
    onCambiarIds,
    nuevas,
    onCambiarNuevas,
    errores,
    errorGeneral,
}: PasoMateriasProps) {
    const [mostrarPegar, setMostrarPegar] = useState(false);
    const [textoPegado, setTextoPegado] = useState('');

    // Códigos que ya están ocupados (existentes + filas nuevas) para sugerir sin repetir
    const codigosUsados = [
        ...materiasExistentes.map((m) => m.codigo),
        ...nuevas.map((fila) => fila.codigo).filter(Boolean),
    ];

    function alternarMateria(id: number) {
        onCambiarIds(
            materiaIds.includes(id)
                ? materiaIds.filter((x) => x !== id)
                : [...materiaIds, id],
        );
    }

    /** Une las materias del periodo anterior a las ya marcadas (solo las activas). */
    function copiarDelPeriodoAnterior() {
        const activas = new Set(materiasExistentes.map((m) => m.materia_id));
        const idsAnteriores = materiasPeriodoAnterior
            .map((m) => m.materia_id)
            .filter((id) => activas.has(id));

        onCambiarIds([...new Set([...materiaIds, ...idsAnteriores])]);
    }

    function cambiarFila(clave: string, cambio: Partial<FilaMateriaNueva>) {
        onCambiarNuevas(
            nuevas.map((fila) => (fila.clave === clave ? { ...fila, ...cambio } : fila)),
        );
    }

    /** Al salir del nombre, si no hay código, propone uno con las iniciales. */
    function sugerirAlSalir(fila: FilaMateriaNueva) {
        if (fila.codigo.trim() || !fila.nombre.trim()) return;

        const otros = codigosUsados.filter((c) => c !== fila.codigo);
        cambiarFila(fila.clave, { codigo: sugerirCodigo(fila.nombre, otros) });
    }

    function agregarPegadas() {
        const filas = parsearListaMaterias(textoPegado, codigosUsados).map((f) =>
            filaNueva(f.nombre, f.codigo),
        );
        if (filas.length === 0) return;

        // Si la última fila estaba vacía, se reemplaza en vez de dejar un hueco
        const base = nuevas.filter((fila) => fila.nombre.trim() || fila.codigo.trim());
        onCambiarNuevas([...base, ...filas]);
        setTextoPegado('');
        setMostrarPegar(false);
    }

    return (
        <div className="space-y-6">
            <div>
                <h2 className="text-base font-semibold text-foreground">Materias del periodo</h2>
                <p className="text-sm text-muted-foreground">
                    Elige las materias que ya tienes y agrega las nuevas en este mismo paso.
                </p>
            </div>

            {errorGeneral && <Alerta tono="aviso">{errorGeneral}</Alerta>}

            {/* ---------- Materias que ya existen ---------- */}
            <section aria-labelledby="titulo-existentes" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 id="titulo-existentes" className="text-sm font-semibold text-foreground">
                        Tus materias{' '}
                        <span className="font-normal text-muted-foreground">
                            ({materiaIds.length} de {materiasExistentes.length} seleccionadas)
                        </span>
                    </h3>

                    <div className="flex flex-wrap gap-2">
                        {materiasPeriodoAnterior.length > 0 && (
                            <button
                                type="button"
                                onClick={copiarDelPeriodoAnterior}
                                className={BOTON_SECUNDARIO}
                                title={`Marca las materias que usaste en ${nombrePeriodoAnterior}`}
                            >
                                <Copy className="size-3.5" aria-hidden="true" />
                                Copiar de {nombrePeriodoAnterior}
                            </button>
                        )}
                        {materiasExistentes.length > 0 && (
                            <>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onCambiarIds(materiasExistentes.map((m) => m.materia_id))
                                    }
                                    className={BOTON_SECUNDARIO}
                                >
                                    Seleccionar todas
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onCambiarIds([])}
                                    className={BOTON_SECUNDARIO}
                                >
                                    Quitar todas
                                </button>
                            </>
                        )}
                    </div>
                </div>

                {cargando && <p className="text-sm text-muted-foreground">Cargando tus materias…</p>}
                {errorCarga && <Alerta tono="error" titulo="No se pudieron cargar tus materias">{errorCarga}</Alerta>}

                {!cargando && !errorCarga && materiasExistentes.length === 0 && (
                    <p className="rounded-md border border-dashed border-input p-4 text-sm text-muted-foreground">
                        Todavía no tienes materias registradas. Agrégalas abajo, en «Materias nuevas».
                    </p>
                )}

                {materiasExistentes.length > 0 && (
                    <ul className="grid gap-2 @min-[440px]:grid-cols-2">
                        {materiasExistentes.map((materia) => {
                            const marcada = materiaIds.includes(materia.materia_id);

                            return (
                                <li key={materia.materia_id}>
                                    <label
                                        className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 text-sm transition-colors ${
                                            marcada
                                                ? 'border-primary/60 bg-secondary'
                                                : 'border-border bg-card hover:border-ring/50'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={marcada}
                                            onChange={() => alternarMateria(materia.materia_id)}
                                            className="size-4 shrink-0 accent-primary"
                                        />
                                        <span className="min-w-0 flex-1 break-words font-medium text-foreground">
                                            {materia.nombre}
                                        </span>
                                        <span className="break-all font-mono text-xs text-muted-foreground">
                                            {materia.codigo}
                                        </span>
                                    </label>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </section>

            {/* ---------- Materias nuevas ---------- */}
            <section aria-labelledby="titulo-nuevas" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 id="titulo-nuevas" className="text-sm font-semibold text-foreground">
                        Materias nuevas{' '}
                        <span className="font-normal text-muted-foreground">(opcional)</span>
                    </h3>
                    <button
                        type="button"
                        onClick={() => setMostrarPegar((valor) => !valor)}
                        className={BOTON_SECUNDARIO}
                        aria-expanded={mostrarPegar}
                    >
                        <ClipboardPaste className="size-3.5" aria-hidden="true" />
                        Pegar varias a la vez
                    </button>
                </div>

                {mostrarPegar && (
                    <div className="space-y-2 rounded-lg border border-border bg-muted p-3">
                        <label htmlFor="pegar-materias" className="text-xs text-muted-foreground">
                            Una materia por línea con el formato <strong>Nombre; CÓDIGO</strong>.
                            El código es opcional: si falta, lo sugerimos. Puedes pegar
                            directamente desde Excel.
                        </label>
                        <textarea
                            id="pegar-materias"
                            rows={4}
                            value={textoPegado}
                            onChange={(e) => setTextoPegado(e.target.value)}
                            placeholder={'Cálculo I; MAT101\nInvestigación Operativa; IO'}
                            className={`${INPUT} border-input font-mono text-xs`}
                        />
                        <button
                            type="button"
                            onClick={agregarPegadas}
                            disabled={!textoPegado.trim()}
                            className={FORM_PRIMARY}
                        >
                            Agregar a la lista
                        </button>
                    </div>
                )}

                {nuevas.length > 0 && (
                    <ul className="space-y-3">
                        {nuevas.map((fila, indice) => {
                            const error = errores[fila.clave];

                            return (
                                <li
                                    key={fila.clave}
                                    className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-xl border border-border bg-muted/30 p-3 @min-[520px]:grid-cols-[minmax(0,1fr)_9rem_auto] @min-[520px]:items-start"
                                >
                                    <div>
                                        <input
                                            aria-label={`Nombre de la materia nueva ${indice + 1}`}
                                            placeholder="Nombre de la materia"
                                            value={fila.nombre}
                                            onChange={(e) =>
                                                cambiarFila(fila.clave, { nombre: e.target.value })
                                            }
                                            onBlur={() => sugerirAlSalir(fila)}
                                            aria-invalid={!!error?.nombre}
                                            className={`${INPUT} ${error?.nombre ? 'border-red-400' : 'border-input'}`}
                                        />
                                        {error?.nombre && (
                                            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error.nombre}</p>
                                        )}
                                    </div>

                                    <div className="col-start-1 row-start-2 @min-[520px]:col-start-auto @min-[520px]:row-start-auto">
                                        <input
                                            aria-label={`Código de la materia nueva ${indice + 1}`}
                                            placeholder="Código"
                                            value={fila.codigo}
                                            onChange={(e) =>
                                                cambiarFila(fila.clave, { codigo: e.target.value })
                                            }
                                            aria-invalid={!!error?.codigo}
                                            className={`${INPUT} font-mono uppercase ${error?.codigo ? 'border-red-400' : 'border-input'}`}
                                        />
                                        {error?.codigo && (
                                            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error.codigo}</p>
                                        )}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            onCambiarNuevas(
                                                nuevas.filter((f) => f.clave !== fila.clave),
                                            )
                                        }
                                        aria-label={`Quitar la materia nueva ${indice + 1}`}
                                        className="col-start-2 row-start-1 inline-flex size-11 items-center justify-center rounded-lg border border-input @min-[520px]:col-start-auto text-muted-foreground hover:bg-red-50 hover:text-red-600 @min-[520px]:row-start-auto"
                                    >
                                        <Trash2 className="size-4" aria-hidden="true" />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}

                <button
                    type="button"
                    onClick={() => onCambiarNuevas([...nuevas, filaNueva()])}
                    className={BOTON_SECUNDARIO}
                >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Agregar otra materia
                </button>
            </section>
        </div>
    );
}


