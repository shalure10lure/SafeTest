'use client';

import { useState } from 'react';
import Link from 'next/link';

import {
    ACCIONES_FILA,
    BTN_EDITAR,
    BTN_NEUTRO,
    BTN_PELIGRO,
    FILA,
    TABLA,
    TABLA_HEAD,
    TD,
    TD_ACCIONES,
    TH,
    TH_ACCIONES,
} from '@/components/ui/tabla-estilos';
import Alerta from '@/components/ui/Alerta';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/ToastProvider';
import { describirError } from '@/lib/mensajes';
import { useEliminar } from '@/lib/useEliminar';

import { periodosService } from '../services/periodos.service';
import type { Periodo } from '../types';

interface Props {
    periodos: Periodo[];
    /** Se llama después de eliminar o activar/desactivar, para recargar la lista. */
    onCambio: () => void;
}

/** Cuántos códigos de materia se muestran antes de resumir con "+N". */
const MAX_CODIGOS = 4;

/** "2027-02-01" -> "01/02/2027" (sin usar Date para evitar desfases de zona horaria). */
function formatearFecha(fecha: string | null): string {
    if (!fecha) return '—';
    const [anio, mes, dia] = fecha.split('-');
    return `${dia}/${mes}/${anio}`;
}

function Estado({ activo }: { activo: boolean }) {
    return (
        <span
            className={`shrink-0 rounded-full border px-2 py-0.5 text-xs ${
                activo
                    ? 'border-success/25 bg-success-background text-success'
                    : 'border-input bg-muted text-muted-foreground'
            }`}
        >
            {activo ? 'Activo' : 'Inactivo'}
        </span>
    );
}

/** Códigos de las materias del periodo: "MAT101, IO, FIS1 +2" */
function Materias({ periodo }: { periodo: Periodo }) {
    if (periodo.materias.length === 0) {
        return <span className="text-muted-foreground">Sin materias</span>;
    }

    const visibles = periodo.materias.slice(0, MAX_CODIGOS).map((m) => m.codigo).join(', ');
    const resto = periodo.materias.length - MAX_CODIGOS;

    return (
        <span title={periodo.materias.map((m) => m.nombre).join(', ')}>
            {visibles}
            {resto > 0 && <span className="text-muted-foreground"> +{resto}</span>}
        </span>
    );
}

export function PeriodoList({ periodos, onCambio }: Props) {
    const toast = useToast();
    const [cambiando, setCambiando] = useState<number | null>(null);
    const [errorEstado, setErrorEstado] = useState<{ titulo: string; detalle: string } | null>(null);

    const eliminacion = useEliminar<Periodo>({
        eliminar: (p) => periodosService.remove(p.semestre_id),
        onEliminado: onCambio,
        mensajeExito: (p) => `Periodo ${p.gestion} eliminado`,
        mensajeFallo: (p) => `No se pudo eliminar el periodo ${p.gestion}`,
    });

    async function alternarEstado(periodo: Periodo) {
        setCambiando(periodo.semestre_id);
        setErrorEstado(null);
        try {
            await periodosService.update(periodo.semestre_id, { activo: !periodo.activo });
            toast.exito(
                periodo.activo
                    ? `Periodo ${periodo.gestion} desactivado`
                    : `Periodo ${periodo.gestion} activado`,
                periodo.activo
                    ? 'Conserva sus datos, pero ya no se ofrece al comparar ni al crear evaluaciones.'
                    : 'Vuelve a estar disponible.',
            );
            onCambio();
        } catch (fallo) {
            setErrorEstado(describirError(fallo, `No se pudo cambiar el estado del periodo ${periodo.gestion}`));
        } finally {
            setCambiando(null);
        }
    }

    if (periodos.length === 0) {
        return (
            <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
                Aún no tienes periodos académicos registrados. Usa{' '}
                <strong>Configurar periodo</strong> para crear el periodo, sus materias y
                paralelos en 3 pasos.
            </p>
        );
    }

    const error = eliminacion.error ?? errorEstado;

    return (
        <div className="@container min-w-0 space-y-3">
            {error && (
                <Alerta
                    tono="error"
                    titulo={error.titulo}
                    onCerrar={() => {
                        eliminacion.limpiarError();
                        setErrorEstado(null);
                    }}
                >
                    {error.detalle}
                </Alerta>
            )}

            {/* Pantallas medianas y grandes: tabla */}
            <div className="hidden overflow-x-auto rounded-xl border border-border bg-card shadow-sm @min-[900px]:block">
                <table className={TABLA}>
                    <thead className={TABLA_HEAD}>
                        <tr>
                            <th className={TH}>Gestión</th>
                            <th className={TH}>Fechas</th>
                            <th className={TH}>Pruebas</th>
                            <th className={TH}>Materias</th>
                            <th className={TH}>Estado</th>
                            <th className={TH_ACCIONES}>Acciones</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {periodos.map((p) => (
                            <tr key={p.semestre_id} className={FILA}>
                                <td className={`${TD} font-medium`}>{p.gestion}</td>
                                <td className={`${TD} text-xs text-muted-foreground`}>
                                    {formatearFecha(p.fecha_inicio)} → {formatearFecha(p.fecha_fin)}
                                </td>
                                <td className={TD}>{p.nro_pruebas}</td>
                                <td className={`${TD} text-xs`}><Materias periodo={p} /></td>
                                <td className={TD}><Estado activo={p.activo} /></td>
                                <td className={TD_ACCIONES}>
                                    <div className={ACCIONES_FILA}>
                                        <Link href={`/docente/periodos/${p.semestre_id}/editar`} className={BTN_EDITAR}>
                                            Editar
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => void alternarEstado(p)}
                                            disabled={cambiando === p.semestre_id}
                                            className={BTN_NEUTRO}
                                        >
                                            {p.activo ? 'Desactivar' : 'Activar'}
                                        </button>
                                        <button type="button" onClick={() => eliminacion.pedir(p)} className={BTN_PELIGRO}>
                                            Eliminar
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Celulares: una tarjeta por periodo */}
            <ul className="grid gap-3 @min-[900px]:hidden">
                {periodos.map((p) => (
                    <li key={p.semestre_id} className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                            <div>
                                <p className="font-semibold">{p.gestion}</p>
                                <p className="text-xs text-muted-foreground">
                                    {formatearFecha(p.fecha_inicio)} → {formatearFecha(p.fecha_fin)} · {p.nro_pruebas} pruebas
                                </p>
                            </div>
                            <Estado activo={p.activo} />
                        </div>
                        <p className="mt-2 text-xs text-muted-foreground">
                            <span className="text-muted-foreground">Materias: </span>
                            <Materias periodo={p} />
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                            <Link href={`/docente/periodos/${p.semestre_id}/editar`} className={BTN_EDITAR}>
                                Editar
                            </Link>
                            <button
                                type="button"
                                onClick={() => void alternarEstado(p)}
                                disabled={cambiando === p.semestre_id}
                                className={BTN_NEUTRO}
                            >
                                {p.activo ? 'Desactivar' : 'Activar'}
                            </button>
                            <button type="button" onClick={() => eliminacion.pedir(p)} className={BTN_PELIGRO}>
                                Eliminar
                            </button>
                        </div>
                    </li>
                ))}
            </ul>

            <ConfirmDialog
                abierto={eliminacion.pendiente !== null}
                titulo={`¿Eliminar el periodo ${eliminacion.pendiente?.gestion ?? ''}?`}
                textoConfirmar="Sí, eliminar"
                varianteConfirmar="destructiva"
                procesando={eliminacion.eliminando}
                onCancelar={eliminacion.cancelar}
                onConfirmar={() => void eliminacion.confirmar()}
            >
                <p>Esta acción no se puede deshacer.</p>
                <p>
                    Solo se puede eliminar si no tiene paralelos ni evaluaciones. Si ya lo
                    usaste, es mejor <strong>desactivarlo</strong>: conserva todo su historial.
                    Tus materias no se borran.
                </p>
            </ConfirmDialog>
        </div>
    );
}


