'use client';

import { FORM_SECONDARY, FORM_PRIMARY } from '@/components/ui/form-styles';
import { useState } from 'react';
import { Plus, X } from 'lucide-react';

import { generarNombresParalelos } from '../utils';

/** Una materia que participa en el periodo, existente o nueva. */
export interface MateriaDelAsistente {
    /** "e-<id>" (existente) o "n-<clave>" (nueva): llave para guardar sus paralelos. */
    clave: string;
    nombre: string;
    codigo: string;
    esNueva: boolean;
}

interface PasoParalelosProps {
    materias: MateriaDelAsistente[];
    paralelos: Record<string, string[]>;
    /** Reemplaza los paralelos de las materias indicadas. */
    onCambiar: (cambios: Record<string, string[]>) => void;
}

const BOTON_SECUNDARIO = FORM_SECONDARY;

/** Paso 3: agregar varios paralelos a cada materia sin salir del asistente. */
export default function PasoParalelos({ materias, paralelos, onCambiar }: PasoParalelosProps) {
    // Texto que se está escribiendo en cada materia
    const [borradores, setBorradores] = useState<Record<string, string>>({});
    const [cantidadTodas, setCantidadTodas] = useState('2');

    function agregarNombre(clave: string) {
        const nombre = (borradores[clave] ?? '').trim();
        if (!nombre) return;

        const actuales = paralelos[clave] ?? [];
        // No se permiten dos paralelos con el mismo nombre en una materia
        if (!actuales.some((n) => n.toLowerCase() === nombre.toLowerCase())) {
            onCambiar({ [clave]: [...actuales, nombre] });
        }
        setBorradores((prev) => ({ ...prev, [clave]: '' }));
    }

    function quitarNombre(clave: string, nombre: string) {
        onCambiar({ [clave]: (paralelos[clave] ?? []).filter((n) => n !== nombre) });
    }

    /** Agrega "Paralelo A", "Paralelo B"... a TODAS las materias hasta llegar a N. */
    function aplicarATodas() {
        const cantidad = Math.min(20, Math.max(1, Number(cantidadTodas) || 1));
        const cambios: Record<string, string[]> = {};

        for (const materia of materias) {
            const actuales = paralelos[materia.clave] ?? [];
            const faltan = Math.max(0, cantidad - actuales.length);
            cambios[materia.clave] = [
                ...actuales,
                ...generarNombresParalelos(faltan, actuales),
            ];
        }

        onCambiar(cambios);
    }

    if (materias.length === 0) {
        return (
            <p className="rounded-md border border-dashed border-input p-4 text-sm text-muted-foreground">
                Primero elige al menos una materia en el paso anterior.
            </p>
        );
    }

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-base font-semibold text-foreground">Paralelos de cada materia</h2>
                <p className="text-sm text-muted-foreground">
                    Es opcional: también puedes crear los paralelos más tarde desde «Mis
                    paralelos».
                </p>
            </div>

            {/* Atajo para el caso más común: mismos paralelos en todas las materias */}
            <div className="flex flex-wrap items-end gap-3 rounded-lg border border-primary/20 bg-secondary/60 p-3">
                <div>
                    <label
                        htmlFor="cantidad-todas"
                        className="mb-1 block text-xs font-medium text-foreground"
                    >
                        Paralelos por materia
                    </label>
                    <input
                        id="cantidad-todas"
                        type="number"
                        min={1}
                        max={20}
                        value={cantidadTodas}
                        onChange={(e) => setCantidadTodas(e.target.value)}
                        className="min-h-11 w-24 rounded-lg border border-input bg-card px-3 py-1.5 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                    />
                </div>
                <button
                    type="button"
                    onClick={aplicarATodas}
                    className={FORM_PRIMARY}
                >
                    Crear en todas las materias
                </button>
                <p className="basis-full text-xs text-muted-foreground sm:basis-auto">
                    Genera «Paralelo 1», «Paralelo 2»… en cada materia. Luego puedes ajustar
                    cada una.
                </p>
            </div>

            <ul className="space-y-3">
                {materias.map((materia) => {
                    const lista = paralelos[materia.clave] ?? [];

                    return (
                        <li
                            key={materia.clave}
                            className="rounded-lg border border-border bg-card p-4"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-semibold text-foreground">
                                    {materia.nombre}{' '}
                                    <span className="font-mono text-xs font-normal text-muted-foreground">
                                        {materia.codigo}
                                    </span>
                                    {materia.esNueva && (
                                        <span className="ml-2 rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-primary">
                                            Nueva
                                        </span>
                                    )}
                                </p>
                                <span className="text-xs text-muted-foreground">
                                    {lista.length} {lista.length === 1 ? 'paralelo' : 'paralelos'}
                                </span>
                            </div>

                            {lista.length > 0 && (
                                <ul className="mt-3 flex flex-wrap gap-2">
                                    {lista.map((nombre) => (
                                        <li
                                            key={nombre}
                                            className="inline-flex max-w-full break-all items-center gap-1 rounded-full border border-primary/20 bg-secondary py-1 pr-1 pl-3 text-xs font-medium text-secondary-foreground"
                                        >
                                            {nombre}
                                            <button
                                                type="button"
                                                onClick={() => quitarNombre(materia.clave, nombre)}
                                                aria-label={`Quitar ${nombre} de ${materia.nombre}`}
                                                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full hover:bg-primary/15"
                                            >
                                                <X className="size-3.5" aria-hidden="true" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}

                            <div className="mt-3 flex flex-wrap gap-2">
                                <input
                                    aria-label={`Nuevo paralelo de ${materia.nombre}`}
                                    placeholder="Ej. Paralelo 3"
                                    value={borradores[materia.clave] ?? ''}
                                    onChange={(e) =>
                                        setBorradores((prev) => ({
                                            ...prev,
                                            [materia.clave]: e.target.value,
                                        }))
                                    }
                                    onKeyDown={(e) => {
                                        // Enter agrega el paralelo sin enviar el asistente
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            agregarNombre(materia.clave);
                                        }
                                    }}
                                    className="min-h-11 min-w-0 basis-full rounded-lg @min-[520px]:basis-40 @min-[520px]:flex-1 border border-input bg-card px-3 py-1.5 text-sm outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
                                />
                                <button
                                    type="button"
                                    onClick={() => agregarNombre(materia.clave)}
                                    className={BOTON_SECUNDARIO}
                                >
                                    <Plus className="size-3.5" aria-hidden="true" />
                                    Agregar
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        onCambiar({
                                            [materia.clave]: [
                                                ...lista,
                                                ...generarNombresParalelos(1, lista),
                                            ],
                                        })
                                    }
                                    className={BOTON_SECUNDARIO}
                                    title="Agrega el siguiente número libre: Paralelo 1, 2, 3…"
                                >
                                    + Siguiente número
                                </button>
                            </div>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}


