'use client';

import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { FormEvent, useState } from 'react';

import Alerta from '@/components/ui/Alerta';
import { describirError } from '@/lib/mensajes';
import { materiasService } from '../services/materias.service';
import type { Materia } from '../types';

interface Props {
    materiaEditar?: Materia | null;
    onGuardado: () => void;
    onCancelar: () => void;
}

export function MateriaForm({
    materiaEditar = null,
    onGuardado,
    onCancelar,
}: Props) {
    const [nombre, setNombre] = useState(materiaEditar?.nombre ?? '');
    const [codigo, setCodigo] = useState(materiaEditar?.codigo ?? '');
    const [descripcion, setDescripcion] = useState(
        materiaEditar?.descripcion ?? '',
    );
    const [activo, setActivo] = useState(materiaEditar?.activo ?? true);
    const [errores, setErrores] = useState<{ nombre?: string; codigo?: string }>({});
    const [mensaje, setMensaje] = useState('');
    const [guardando, setGuardando] = useState(false);

    async function guardar(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setMensaje('');

        const nuevos: typeof errores = {};
        if (!nombre.trim()) nuevos.nombre = 'El nombre es obligatorio';
        if (!codigo.trim()) nuevos.codigo = 'El código es obligatorio';
        setErrores(nuevos);
        if (Object.keys(nuevos).length > 0) return;

        try {
            setGuardando(true);

            if (materiaEditar) {
                await materiasService.update(materiaEditar.materia_id, {
                    nombre,
                    codigo,
                    descripcion,
                    activo,
                });
            } else {
                await materiasService.create({ nombre, codigo, descripcion });
            }

            onGuardado();
        } catch (err) {
            const { titulo, detalle } = describirError(err, 'No se pudo guardar la materia');
            setMensaje(`${titulo}. ${detalle}`);
        } finally {
            setGuardando(false);
        }
    }

    const input = FORM_INPUT;

    return (
        <form
            onSubmit={guardar}
            className="@container w-full min-w-0 max-w-2xl space-y-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6"
        >
            <div>
                <h2 className="font-semibold">Datos de la materia</h2>
                <p className="text-sm text-muted-foreground">
                    La materia quedará asociada únicamente a tu cuenta.
                </p>
            </div>

            <div className="grid gap-4 @min-[480px]:grid-cols-3">
                <div className="@min-[480px]:col-span-2">
                    <label htmlFor="nombre" className="mb-1 block text-sm font-medium">Nombre</label>
                    <input
                        className={input}
                        id="nombre" aria-invalid={!!errores.nombre}
                        value={nombre}
                        onChange={(e) => setNombre(e.target.value)}
                    />
                    {errores.nombre && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errores.nombre}</p>
                    )}
                </div>

                <div>
                    <label htmlFor="codigo" className="mb-1 block text-sm font-medium">Código</label>
                    <input
                        className={input}
                        id="codigo" aria-invalid={!!errores.codigo}
                        value={codigo}
                        onChange={(e) => setCodigo(e.target.value)}
                    />
                    {errores.codigo && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errores.codigo}</p>
                    )}
                </div>
            </div>

            <div>
                <label htmlFor="descripcion" className="mb-1 block text-sm font-medium">
                    Descripción <span className="text-muted-foreground">(opcional)</span>
                </label>
                <textarea
                    rows={3}
                    className={input}
                        id="descripcion"
                    value={descripcion}
                    onChange={(e) => setDescripcion(e.target.value)}
                />
            </div>

            {materiaEditar && (
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        className="size-4 shrink-0 accent-primary"
                        checked={activo}
                        onChange={(e) => setActivo(e.target.checked)}
                    />
                    Materia activa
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
                    {guardando ? 'Guardando...' : 'Guardar cambios'}
                </button>
            </div>
        </form>
    );
}


