'use client';

import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';

import { Card, CardHeader } from '@/components/ui/Card';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';

import { estudianteGrupalService as servicio } from '../services/estudiante-grupal.service';
import type { EspacioTrabajo, EstadoTarea, TareaVista } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    espacio: EspacioTrabajo;
    soloLectura: boolean;
    onActualizar: (nuevo: EspacioTrabajo) => void;
}

const MAX_TITULO = 200;
const MAX_DESCRIPCION = 2000;

/** Tareas internas del equipo: ayudan a repartirse el trabajo, no son obligatorias ni cuentan para la nota. */
export default function TareasEquipo({ espacio, soloLectura, onActualizar }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [titulo, setTitulo] = useState('');
    const [descripcion, setDescripcion] = useState('');
    const [responsable, setResponsable] = useState('');
    const [editando, setEditando] = useState<number | null>(null);
    const [edicionTitulo, setEdicionTitulo] = useState('');
    const [edicionDescripcion, setEdicionDescripcion] = useState('');
    const evaluacionId = espacio.evaluacion.id;
    const tareas = espacio.tareas ?? [];
    const integrantes = espacio.equipo?.integrantes ?? [];

    const crear = async () => {
        if (!titulo.trim()) return;
        const nuevo = await ejecutar(
            () => servicio.crearTarea(evaluacionId, titulo.trim(), responsable ? Number(responsable) : null, descripcion.trim() || null),
            'No se pudo crear la tarea',
        );
        if (nuevo) {
            setTitulo('');
            setDescripcion('');
            setResponsable('');
            onActualizar(nuevo);
        }
    };

    const actualizar = async (
        tareaId: number,
        cambios: { titulo?: string; descripcion?: string | null; estado?: EstadoTarea; asignada_a_id?: number | null },
    ) => {
        const nuevo = await ejecutar(() => servicio.actualizarTarea(evaluacionId, tareaId, cambios), 'No se pudo actualizar la tarea');
        if (nuevo) onActualizar(nuevo);
        return Boolean(nuevo);
    };

    const eliminar = async (tareaId: number) => {
        const nuevo = await ejecutar(() => servicio.eliminarTarea(evaluacionId, tareaId), 'No se pudo eliminar la tarea');
        if (nuevo) onActualizar(nuevo);
    };

    const empezarEdicion = (tarea: TareaVista) => {
        setEditando(tarea.id);
        setEdicionTitulo(tarea.titulo);
        setEdicionDescripcion(tarea.descripcion ?? '');
    };

    const guardarEdicion = async (tareaId: number) => {
        if (!edicionTitulo.trim()) return;
        const guardada = await actualizar(tareaId, { titulo: edicionTitulo.trim(), descripcion: edicionDescripcion.trim() || null });
        if (guardada) setEditando(null);
    };

    return (
        <Card className="space-y-4 p-5">
            <CardHeader
                titulo="Tareas del equipo"
                descripcion="Para repartirse el trabajo y marcar el avance. Son opcionales: no hacen falta para entregar y no cambian la calificación."
            />

            {tareas.length === 0 && <p className="text-sm text-muted-foreground">Aún no hay tareas. Creen la primera.</p>}

            <ul className="divide-y divide-border">
                {tareas.map((tarea) => (
                    <li key={tarea.id} className="space-y-2 py-3">
                        {editando === tarea.id ? (
                            <div className="space-y-2">
                                <label className="block text-sm font-medium">
                                    Título
                                    <input className={FORM_INPUT} value={edicionTitulo} maxLength={MAX_TITULO} onChange={(e) => setEdicionTitulo(e.target.value)} />
                                </label>
                                <label className="block text-sm font-medium">
                                    Descripción (opcional)
                                    <textarea
                                        className={`${FORM_INPUT} min-h-20`}
                                        value={edicionDescripcion}
                                        maxLength={MAX_DESCRIPCION}
                                        onChange={(e) => setEdicionDescripcion(e.target.value)}
                                    />
                                </label>
                                <div className="flex gap-2">
                                    <button type="button" className={FORM_PRIMARY} disabled={ocupado || !edicionTitulo.trim()} onClick={() => void guardarEdicion(tarea.id)}>
                                        Guardar
                                    </button>
                                    <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => setEditando(null)}>
                                        Cancelar
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <div className="min-w-0">
                                <p className="break-words text-sm font-medium">{tarea.titulo}</p>
                                {tarea.descripcion && (
                                    <details className="mt-1 text-sm">
                                        <summary className="cursor-pointer text-xs font-medium text-primary">Ver descripción</summary>
                                        <p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{tarea.descripcion}</p>
                                    </details>
                                )}
                            </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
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
                            {!soloLectura && editando !== tarea.id && (
                                <>
                                    <button type="button" className={FORM_SECONDARY} aria-label={`Editar «${tarea.titulo}»`} disabled={ocupado} onClick={() => empezarEdicion(tarea)}>
                                        <Pencil className="size-4" aria-hidden="true" />
                                    </button>
                                    <button type="button" className={FORM_SECONDARY} aria-label={`Eliminar «${tarea.titulo}»`} disabled={ocupado} onClick={() => void eliminar(tarea.id)}>
                                        <Trash2 className="size-4 text-destructive" aria-hidden="true" />
                                    </button>
                                </>
                            )}
                        </div>
                    </li>
                ))}
            </ul>

            {!soloLectura && (
                <div className="space-y-3 border-t border-border pt-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <label className="text-sm font-medium">
                            Título de la tarea
                            <input
                                className={FORM_INPUT}
                                value={titulo}
                                maxLength={MAX_TITULO}
                                placeholder="Ej.: Investigar antecedentes"
                                onChange={(e) => setTitulo(e.target.value)}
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
                    </div>
                    <label className="block text-sm font-medium">
                        Descripción (opcional)
                        <textarea
                            className={`${FORM_INPUT} min-h-20`}
                            value={descripcion}
                            maxLength={MAX_DESCRIPCION}
                            placeholder="Detalle de lo que hay que hacer"
                            onChange={(e) => setDescripcion(e.target.value)}
                        />
                    </label>
                    <button type="button" className={FORM_SECONDARY} disabled={ocupado || !titulo.trim()} onClick={() => void crear()}>
                        <Plus className="size-4" aria-hidden="true" /> Agregar tarea
                    </button>
                </div>
            )}
        </Card>
    );
}
