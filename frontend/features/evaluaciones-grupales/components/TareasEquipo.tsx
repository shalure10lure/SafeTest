'use client';

import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';

import { Card, CardHeader } from '@/components/ui/Card';
import { FORM_INPUT, FORM_SECONDARY } from '@/components/ui/form-styles';

import { estudianteGrupalService as servicio } from '../services/estudiante-grupal.service';
import type { EspacioTrabajo, EstadoTarea } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    espacio: EspacioTrabajo;
    soloLectura: boolean;
    onActualizar: (nuevo: EspacioTrabajo) => void;
}

export default function TareasEquipo({ espacio, soloLectura, onActualizar }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [titulo, setTitulo] = useState('');
    const [responsable, setResponsable] = useState('');
    const evaluacionId = espacio.evaluacion.id;
    const tareas = espacio.tareas ?? [];
    const integrantes = espacio.equipo?.integrantes ?? [];

    const crear = async () => {
        if (!titulo.trim()) return;
        const nuevo = await ejecutar(
            () => servicio.crearTarea(evaluacionId, titulo.trim(), responsable ? Number(responsable) : null),
            'No se pudo crear la tarea',
        );
        if (nuevo) {
            setTitulo('');
            setResponsable('');
            onActualizar(nuevo);
        }
    };

    const actualizar = async (
        tareaId: number,
        cambios: { estado?: EstadoTarea; asignada_a_id?: number | null },
    ) => {
        const nuevo = await ejecutar(() => servicio.actualizarTarea(evaluacionId, tareaId, cambios), 'No se pudo actualizar la tarea');
        if (nuevo) onActualizar(nuevo);
    };

    const eliminar = async (tareaId: number) => {
        const nuevo = await ejecutar(() => servicio.eliminarTarea(evaluacionId, tareaId), 'No se pudo eliminar la tarea');
        if (nuevo) onActualizar(nuevo);
    };

    return (
        <Card className="space-y-4 p-5">
            <CardHeader titulo="Tareas del equipo" descripcion="Repártanse el trabajo y marquen el avance." />

            {tareas.length === 0 && <p className="text-sm text-muted-foreground">Aún no hay tareas. Creen la primera.</p>}

            <ul className="divide-y divide-border">
                {tareas.map((tarea) => (
                    <li key={tarea.id} className="flex flex-wrap items-center gap-2 py-3">
                        <span className="min-w-40 flex-1 text-sm font-medium">{tarea.titulo}</span>
                        <select
                            className={`${FORM_INPUT} max-w-44`}
                            aria-label={`Responsable de «${tarea.titulo}»`}
                            value={tarea.asignada_a_id ?? ''}
                            disabled={soloLectura || ocupado}
                            onChange={(e) => void actualizar(tarea.id, { asignada_a_id: e.target.value ? Number(e.target.value) : null })}
                        >
                            <option value="">Sin responsable</option>
                            {integrantes.map((i) => (
                                <option key={i.estudiante_id} value={i.estudiante_id}>
                                    {i.soy_yo ? 'Yo' : i.nombre_completo}
                                </option>
                            ))}
                        </select>
                        <select
                            className={`${FORM_INPUT} max-w-36`}
                            aria-label={`Estado de «${tarea.titulo}»`}
                            value={tarea.estado}
                            disabled={soloLectura || ocupado}
                            onChange={(e) => void actualizar(tarea.id, { estado: e.target.value as EstadoTarea })}
                        >
                            <option value="pendiente">Pendiente</option>
                            <option value="en_proceso">En proceso</option>
                            <option value="completada">Completada</option>
                        </select>
                        {!soloLectura && (
                            <button type="button" className={FORM_SECONDARY} aria-label={`Eliminar «${tarea.titulo}»`} disabled={ocupado} onClick={() => void eliminar(tarea.id)}>
                                <Trash2 className="size-4 text-destructive" />
                            </button>
                        )}
                    </li>
                ))}
            </ul>

            {!soloLectura && (
                <div className="flex flex-wrap items-end gap-2 border-t border-border pt-4">
                    <label className="min-w-48 flex-1 text-sm font-medium">
                        Nueva tarea
                        <input
                            className={FORM_INPUT}
                            value={titulo}
                            maxLength={200}
                            placeholder="Ej.: Investigar antecedentes"
                            onChange={(e) => setTitulo(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && void crear()}
                        />
                    </label>
                    <label className="text-sm font-medium">
                        Responsable
                        <select className={FORM_INPUT} value={responsable} onChange={(e) => setResponsable(e.target.value)}>
                            <option value="">Sin asignar</option>
                            {integrantes.map((i) => (
                                <option key={i.estudiante_id} value={i.estudiante_id}>
                                    {i.soy_yo ? 'Yo' : i.nombre_completo}
                                </option>
                            ))}
                        </select>
                    </label>
                    <button type="button" className={FORM_SECONDARY} disabled={ocupado || !titulo.trim()} onClick={() => void crear()}>
                        <Plus className="size-4" aria-hidden="true" /> Agregar
                    </button>
                </div>
            )}
        </Card>
    );
}
