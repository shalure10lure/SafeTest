'use client';

import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { FormEvent, useEffect, useState } from 'react';

import Alerta from '@/components/ui/Alerta';
import { describirError } from '@/lib/mensajes';
import { materiasService } from '@/features/materias/services/materias.service';
import type { Materia } from '@/features/materias/types';

import { periodosService } from '../services/periodos.service';
import type { Periodo } from '../types';

interface Props {
    periodoEditar?: Periodo | null;
    onGuardado: () => void;
    onCancelar: () => void;
}

export function PeriodoForm({
    periodoEditar = null,
    onGuardado,
    onCancelar,
}: Props) {
    const [gestion, setGestion] = useState(periodoEditar?.gestion ?? '');
    const [nroPruebas, setNroPruebas] = useState(
        String(periodoEditar?.nro_pruebas ?? 1),
    );
    const [fechaInicio, setFechaInicio] = useState(
        periodoEditar?.fecha_inicio ?? '',
    );
    const [fechaFin, setFechaFin] = useState(periodoEditar?.fecha_fin ?? '');
    const [activo, setActivo] = useState(periodoEditar?.activo ?? true);
    const [materiaIds, setMateriaIds] = useState<number[]>(
        periodoEditar?.materias.map((m) => m.materia_id) ?? [],
    );

    const [materias, setMaterias] = useState<Materia[]>([]);
    const [errores, setErrores] = useState<Record<string, string>>({});
    const [mensaje, setMensaje] = useState('');
    const [guardando, setGuardando] = useState(false);

    useEffect(() => {
        materiasService.getAll().then(setMaterias).catch((fallo) => {
            const { titulo, detalle } = describirError(fallo, 'No se pudieron cargar tus materias');
            setMensaje(`${titulo}. ${detalle}`);
        });
    }, []);

    function toggleMateria(id: number) {
        setMateriaIds((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
        );
    }

    async function guardar(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setMensaje('');

        const nuevos: Record<string, string> = {};
        if (!gestion.trim()) nuevos.gestion = 'La gestión es obligatoria';
        if (!Number.isInteger(Number(nroPruebas)) || Number(nroPruebas) < 1) {
            nuevos.nroPruebas = 'Debe ser un entero mayor o igual a 1';
        }
        if (!fechaInicio) nuevos.fechaInicio = 'La fecha de inicio es obligatoria';
        if (!fechaFin) nuevos.fechaFin = 'La fecha de fin es obligatoria';
        if (fechaInicio && fechaFin && fechaFin < fechaInicio) {
            nuevos.fechaFin = 'La fecha de fin no puede ser anterior al inicio';
        }
        setErrores(nuevos);
        if (Object.keys(nuevos).length > 0) return;

        try {
            setGuardando(true);

            if (periodoEditar) {
                await periodosService.update(periodoEditar.semestre_id, {
                    gestion,
                    nro_pruebas: Number(nroPruebas),
                    fecha_inicio: fechaInicio,
                    fecha_fin: fechaFin,
                    activo,
                    materiaIds,
                });
            } else {
                await periodosService.create({
                    gestion,
                    nro_pruebas: Number(nroPruebas),
                    fecha_inicio: fechaInicio,
                    fecha_fin: fechaFin,
                    materiaIds,
                });
            }

            onGuardado();
        } catch (err) {
            const { titulo, detalle } = describirError(err, 'No se pudo guardar el periodo');
            setMensaje(`${titulo}. ${detalle}`);
        } finally {
            setGuardando(false);
        }
    }

    const input = FORM_INPUT;
    const error = 'mt-1 text-xs text-red-600 dark:text-red-400';

    return (
        <form
            onSubmit={guardar}
            className="@container w-full min-w-0 max-w-2xl space-y-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6"
        >
            <div>
                <h2 className="font-semibold">Datos del periodo</h2>
                <p className="text-sm text-muted-foreground">
                    El periodo quedará asociado únicamente a tu cuenta.
                </p>
            </div>

            <div className="grid gap-4 @min-[480px]:grid-cols-3">
                <div className="@min-[480px]:col-span-2">
                    <label htmlFor="gestion" className="mb-1 block text-sm font-medium">Gestión</label>
                    <input
                        className={input}
                        placeholder="2026-II"
                        id="gestion" aria-invalid={!!errores.gestion}
                        value={gestion}
                        onChange={(e) => setGestion(e.target.value)}
                    />
                    {errores.gestion && <p className={error}>{errores.gestion}</p>}
                </div>

                <div>
                    <label htmlFor="nroPruebas" className="mb-1 block text-sm font-medium">N.° pruebas</label>
                    <input
                        type="number"
                        min={1}
                        className={input}
                        id="nroPruebas" aria-invalid={!!errores.nroPruebas}
                        value={nroPruebas}
                        onChange={(e) => setNroPruebas(e.target.value)}
                    />
                    {errores.nroPruebas && <p className={error}>{errores.nroPruebas}</p>}
                </div>
            </div>

            <div className="grid gap-4 @min-[440px]:grid-cols-2">
                <div>
                    <label htmlFor="fechaInicio" className="mb-1 block text-sm font-medium">Inicio</label>
                    <input
                        type="date"
                        className={input}
                        id="fechaInicio" aria-invalid={!!errores.fechaInicio}
                        value={fechaInicio}
                        onChange={(e) => setFechaInicio(e.target.value)}
                    />
                    {errores.fechaInicio && <p className={error}>{errores.fechaInicio}</p>}
                </div>

                <div>
                    <label htmlFor="fechaFin" className="mb-1 block text-sm font-medium">Fin</label>
                    <input
                        type="date"
                        className={input}
                        id="fechaFin" aria-invalid={!!errores.fechaFin}
                        value={fechaFin}
                        onChange={(e) => setFechaFin(e.target.value)}
                    />
                    {errores.fechaFin && <p className={error}>{errores.fechaFin}</p>}
                </div>
            </div>

            <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="block text-sm font-medium">
                        Materias del periodo{' '}
                        <span className="text-muted-foreground">(opcional)</span>
                    </span>
                    {materias.length > 0 && (
                        <span className="flex gap-3 text-xs">
                            <button
                                type="button"
                                onClick={() => setMateriaIds(materias.map((m) => m.materia_id))}
                                className="text-primary hover:underline"
                            >
                                Seleccionar todas
                            </button>
                            <button
                                type="button"
                                onClick={() => setMateriaIds([])}
                                className="text-muted-foreground hover:underline"
                            >
                                Quitar todas
                            </button>
                        </span>
                    )}
                </div>

                {materias.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        No tienes materias registradas todavía.
                    </p>
                ) : (
                    <div className="space-y-1 rounded-md border p-3">
                        {materias.map((m) => (
                            <label key={m.materia_id} className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                        className="size-4 shrink-0 accent-primary"
                                    checked={materiaIds.includes(m.materia_id)}
                                    onChange={() => toggleMateria(m.materia_id)}
                                />
                                {m.nombre}{' '}
                                <span className="font-mono text-xs text-muted-foreground">
                                    ({m.codigo})
                                </span>
                            </label>
                        ))}
                    </div>
                )}
            </div>

            {periodoEditar && (
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        className="size-4 shrink-0 accent-primary"
                        checked={activo}
                        onChange={(e) => setActivo(e.target.checked)}
                    />
                    Periodo activo
                </label>
            )}

            {mensaje && (
                <Alerta tono="error" onCerrar={() => setMensaje('')}>
                    {mensaje}
                </Alerta>
            )}

            <div className="flex flex-col-reverse gap-2 border-t pt-4 @min-[480px]:flex-row @min-[480px]:justify-end">
                <button
                    type="button"
                    onClick={onCancelar}
                    className={FORM_SECONDARY}
                >
                    Cancelar
                </button>
                <button
                    type="submit"
                    disabled={guardando}
                    className={FORM_PRIMARY}
                >
                    {guardando ? 'Guardando...' : 'Guardar'}
                </button>
            </div>
        </form>
    );
}


