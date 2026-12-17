'use client';

import { useState } from 'react';
import { Lock, LockOpen, Pencil, Plus, Shuffle, Trash2, UserMinus } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal, ListadoEquipos } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
}

export default function PestanaEquipos({ evaluacion, onCambio }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const { datos: cargado, error: errorCarga, recargar } = useCargaPanel(
        () => servicio.equipos(evaluacion.id),
        'No se pudieron cargar los equipos',
        evaluacion.id,
    );
    // Cada acción devuelve el listado actualizado; reemplaza al cargado inicialmente.
    const [local, setListado] = useState<ListadoEquipos | null>(null);
    const listado = local ?? cargado;
    const [avisos, setAvisos] = useState<string[]>([]);
    const [confirmarAuto, setConfirmarAuto] = useState(false);
    const [rehacer, setRehacer] = useState(false);
    const [nuevoNombre, setNuevoNombre] = useState('');
    const [editando, setEditando] = useState<{ id: number; nombre: string } | null>(null);
    const [aEliminar, setAEliminar] = useState<{ id: number; nombre: string } | null>(null);

    const aplicar = (nuevo: ListadoEquipos | null) => {
        if (!nuevo) return;
        setListado(nuevo);
        setAvisos(nuevo.advertencias ?? []);
    };

    const refrescarPreparacion = async () => {
        try {
            onCambio(await servicio.obtener(evaluacion.id));
        } catch {
            /* la pestaña de preparación se actualizará en la próxima carga */
        }
    };

    const formar = async () => {
        setConfirmarAuto(false);
        aplicar(
            await ejecutar(
                () => servicio.formarEquipos(evaluacion.id, rehacer),
                'No se pudieron formar los equipos',
                'Equipos formados.',
            ),
        );
        await refrescarPreparacion();
    };

    const crear = async () => {
        const nuevo = await ejecutar(
            () => servicio.crearEquipo(evaluacion.id, { nombre: nuevoNombre.trim() || undefined }),
            'No se pudo crear el equipo',
            'Equipo creado.',
        );
        if (nuevo) setNuevoNombre('');
        aplicar(nuevo);
        await refrescarPreparacion();
    };

    const mover = async (equipoId: number, estudianteId: number) => {
        aplicar(
            await ejecutar(
                () => servicio.moverIntegrante(evaluacion.id, equipoId, estudianteId),
                'No se pudo mover al estudiante',
            ),
        );
        await refrescarPreparacion();
    };

    const quitar = async (equipoId: number, estudianteId: number) => {
        aplicar(
            await ejecutar(
                () => servicio.quitarIntegrante(evaluacion.id, equipoId, estudianteId),
                'No se pudo quitar al estudiante',
            ),
        );
        await refrescarPreparacion();
    };

    const renombrar = async () => {
        if (!editando || !editando.nombre.trim()) return;
        const nuevo = await ejecutar(
            () => servicio.renombrarEquipo(evaluacion.id, editando.id, editando.nombre),
            'No se pudo renombrar el equipo',
        );
        if (nuevo) setEditando(null);
        aplicar(nuevo);
    };

    const eliminar = async () => {
        if (!aEliminar) return;
        const equipoId = aEliminar.id;
        setAEliminar(null);
        aplicar(
            await ejecutar(
                () => servicio.eliminarEquipo(evaluacion.id, equipoId),
                'No se pudo eliminar el equipo',
                'Equipo eliminado.',
            ),
        );
        await refrescarPreparacion();
    };

    const alternarBloqueo = async () => {
        const nueva = await ejecutar(
            () => servicio.actualizar(evaluacion.id, { equipos_bloqueados: !evaluacion.equipos_bloqueados }),
            'No se pudo cambiar el bloqueo',
            evaluacion.equipos_bloqueados ? 'Equipos desbloqueados.' : 'Equipos bloqueados.',
        );
        if (nueva) {
            onCambio(nueva);
            setListado(null);
            await recargar();
        }
    };

    if (errorCarga && !listado) return <Alerta tono="error" titulo="No se pudieron cargar los equipos">{errorCarga}</Alerta>;
    if (!listado) return <p className="text-sm text-muted-foreground">Cargando equipos…</p>;

    const bloqueado = listado.equipos_bloqueados;

    return (
        <div className="space-y-5">
            <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                <p className="text-sm text-muted-foreground">
                    Máximo {listado.integrantes_por_equipo} integrantes por equipo.{' '}
                    {listado.sin_equipo.length > 0
                        ? `${listado.sin_equipo.length} estudiante(s) sin equipo.`
                        : 'Todos tienen equipo.'}
                </p>
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={FORM_SECONDARY} onClick={() => void alternarBloqueo()} disabled={ocupado}>
                        {bloqueado ? <LockOpen className="size-4" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
                        {bloqueado ? 'Desbloquear equipos' : 'Bloquear equipos'}
                    </button>
                    <button
                        type="button"
                        className={FORM_PRIMARY}
                        disabled={ocupado || bloqueado}
                        onClick={() => {
                            setRehacer(false);
                            setConfirmarAuto(true);
                        }}
                    >
                        <Shuffle className="size-4" aria-hidden="true" /> Formar automáticamente
                    </button>
                </div>
            </Card>

            {bloqueado && (
                <Alerta tono="aviso" titulo="Los equipos están bloqueados">
                    Desbloquéalos para mover estudiantes o crear equipos.
                </Alerta>
            )}
            {avisos.map((aviso) => (
                <Alerta key={aviso} tono="aviso" titulo={aviso} />
            ))}

            <div className="flex flex-wrap items-end gap-2">
                <label className="min-w-56 flex-1 text-sm font-medium">
                    Crear equipo vacío
                    <input
                        className={FORM_INPUT}
                        placeholder="Nombre (opcional, ej. Los Andes)"
                        value={nuevoNombre}
                        maxLength={100}
                        onChange={(e) => setNuevoNombre(e.target.value)}
                    />
                </label>
                <button type="button" className={FORM_SECONDARY} disabled={ocupado || bloqueado} onClick={() => void crear()}>
                    <Plus className="size-4" aria-hidden="true" /> Crear equipo
                </button>
            </div>

            {listado.sin_equipo.length > 0 && (
                <Card className="space-y-3 border-amber-300 p-4 dark:border-amber-800">
                    <h3 className="text-sm font-semibold">Sin equipo ({listado.sin_equipo.length})</h3>
                    <ul className="divide-y divide-border">
                        {listado.sin_equipo.map((persona) => (
                            <li key={persona.estudiante_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                                <span className="text-sm">{persona.nombre_completo}</span>
                                <select
                                    className={`${FORM_INPUT} max-w-52`}
                                    aria-label={`Agregar a ${persona.nombre_completo} a un equipo`}
                                    value=""
                                    disabled={ocupado || bloqueado || listado.equipos.length === 0}
                                    onChange={(e) => e.target.value && void mover(Number(e.target.value), persona.estudiante_id)}
                                >
                                    <option value="">Agregar a…</option>
                                    {listado.equipos.map((eq) => (
                                        <option key={eq.id} value={eq.id} disabled={eq.integrantes.length >= listado.integrantes_por_equipo}>
                                            {eq.nombre} ({eq.integrantes.length}/{listado.integrantes_por_equipo})
                                        </option>
                                    ))}
                                </select>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}

            <div className="grid gap-4 md:grid-cols-2">
                {listado.equipos.map((equipo) => (
                    <Card key={equipo.id} className="space-y-3 p-4">
                        <div className="flex items-center justify-between gap-2">
                            {editando?.id === equipo.id ? (
                                <input
                                    className={FORM_INPUT}
                                    autoFocus
                                    value={editando.nombre}
                                    maxLength={100}
                                    aria-label="Nuevo nombre del equipo"
                                    onChange={(e) => setEditando({ id: equipo.id, nombre: e.target.value })}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') void renombrar();
                                        if (e.key === 'Escape') setEditando(null);
                                    }}
                                    onBlur={() => void renombrar()}
                                />
                            ) : (
                                <h3 className="text-sm font-semibold">{equipo.nombre}</h3>
                            )}
                            <div className="flex items-center gap-1">
                                <Badge tono={equipo.integrantes.length >= 2 ? 'slate' : 'amber'}>
                                    {equipo.integrantes.length}/{listado.integrantes_por_equipo}
                                </Badge>
                                <button
                                    type="button"
                                    className={FORM_SECONDARY}
                                    aria-label={`Renombrar ${equipo.nombre}`}
                                    onClick={() => setEditando({ id: equipo.id, nombre: equipo.nombre })}
                                >
                                    <Pencil className="size-4" />
                                </button>
                                <button
                                    type="button"
                                    className={FORM_SECONDARY}
                                    aria-label={`Eliminar ${equipo.nombre}`}
                                    disabled={bloqueado}
                                    onClick={() => setAEliminar({ id: equipo.id, nombre: equipo.nombre })}
                                >
                                    <Trash2 className="size-4 text-destructive" />
                                </button>
                            </div>
                        </div>

                        {equipo.integrantes.length === 0 ? (
                            <p className="text-xs text-muted-foreground">Sin integrantes todavía.</p>
                        ) : (
                            <ul className="divide-y divide-border">
                                {equipo.integrantes.map((persona) => (
                                    <li key={persona.estudiante_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                                        <span className="min-w-0 truncate text-sm">{persona.nombre_completo}</span>
                                        <div className="flex items-center gap-1">
                                            <select
                                                className={`${FORM_INPUT} max-w-40`}
                                                aria-label={`Mover a ${persona.nombre_completo}`}
                                                value=""
                                                disabled={ocupado || bloqueado}
                                                onChange={(e) => e.target.value && void mover(Number(e.target.value), persona.estudiante_id)}
                                            >
                                                <option value="">Mover a…</option>
                                                {listado.equipos
                                                    .filter((otro) => otro.id !== equipo.id)
                                                    .map((otro) => (
                                                        <option key={otro.id} value={otro.id} disabled={otro.integrantes.length >= listado.integrantes_por_equipo}>
                                                            {otro.nombre}
                                                        </option>
                                                    ))}
                                            </select>
                                            <button
                                                type="button"
                                                className={FORM_SECONDARY}
                                                aria-label={`Quitar a ${persona.nombre_completo} del equipo`}
                                                disabled={ocupado || bloqueado}
                                                onClick={() => void quitar(equipo.id, persona.estudiante_id)}
                                            >
                                                <UserMinus className="size-4" />
                                            </button>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>
                ))}
            </div>

            {listado.equipos.length === 0 && (
                <p className="rounded-xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">
                    Todavía no hay equipos. Fórmalos automáticamente o crea uno vacío y agrega estudiantes.
                </p>
            )}

            <ConfirmDialog
                abierto={confirmarAuto}
                titulo="Formar equipos automáticamente"
                textoConfirmar="Formar equipos"
                procesando={ocupado}
                onConfirmar={() => void formar()}
                onCancelar={() => setConfirmarAuto(false)}
            >
                <p>
                    Se reparte al azar a los estudiantes sin equipo en equipos de hasta {listado.integrantes_por_equipo}{' '}
                    integrantes, lo más parejos posible.
                </p>
                {listado.equipos.length > 0 && (
                    <label className="mt-3 flex items-start gap-2 text-sm">
                        <input
                            type="checkbox"
                            className="mt-1 size-4 accent-primary"
                            checked={rehacer}
                            onChange={(e) => setRehacer(e.target.checked)}
                        />
                        <span>
                            Deshacer los equipos actuales y empezar de cero
                            <span className="block text-xs text-muted-foreground">
                                Solo es posible si ningún equipo tiene trabajo registrado.
                            </span>
                        </span>
                    </label>
                )}
            </ConfirmDialog>

            <ConfirmDialog
                abierto={aEliminar !== null}
                titulo="Eliminar equipo"
                textoConfirmar="Eliminar"
                varianteConfirmar="destructiva"
                procesando={ocupado}
                onConfirmar={() => void eliminar()}
                onCancelar={() => setAEliminar(null)}
            >
                ¿Eliminar «{aEliminar?.nombre}»? Sus integrantes quedarán sin equipo.
            </ConfirmDialog>
        </div>
    );
}
