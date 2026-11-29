'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Check, History, RefreshCw } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import { estudiantePanelService } from '@/features/estudiante-panel/estudiante-panel.service';
import type { FilaHistorial } from '@/features/estudiante-panel/types';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';
import {
    NOTA_MINIMA_APROBACION,
    claseColorNota,
    formatoNumero,
    porcentajeDeNota,
} from '@/features/resultados-estudiante/resumen';

const FORMATO_FECHA = new Intl.DateTimeFormat('es-BO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/La_Paz',
});

// Porcentaje de una fila (null si no se puede calcular).
const porcentajeFila = (fila: FilaHistorial) =>
    porcentajeDeNota(fila.nota_final, fila.puntaje_total);

// Promedio (0-100) de una lista de filas; null si no hay datos.
function promedio(filas: FilaHistorial[]): number | null {
    const valores = filas.map(porcentajeFila).filter((v): v is number => v !== null);
    return valores.length === 0
        ? null
        : Math.round(valores.reduce((a, b) => a + b, 0) / valores.length);
}

/** Historial de resultados publicados, agrupado por periodo. */
export default function HistorialPage() {
    const { datos, cargando, error, recargar } = useCargaPanel(
        () => estudiantePanelService.historial(),
        'No se pudo cargar tu historial',
    );
    const filas = datos ?? [];

    // Filtros elegidos ("" = todas / todos).
    const [materia, setMateria] = useState('');
    const [periodo, setPeriodo] = useState('');

    // Opciones de los filtros (sin repetidos).
    const materias = [...new Set(filas.map((f) => f.materia).filter((m): m is string => !!m))].sort();
    const periodos = [...new Set(filas.map((f) => f.periodo).filter((p): p is string => !!p))].sort().reverse();

    // Filas que cumplen los filtros.
    const visibles = filas.filter(
        (f) => (!materia || f.materia === materia) && (!periodo || f.periodo === periodo),
    );

    // Agrupa por periodo; primero el periodo con la entrega más reciente.
    const marcaTiempo = (fila: FilaHistorial) =>
        fila.fecha_envio ? new Date(fila.fecha_envio).getTime() : 0;
    const grupos = [...new Set(visibles.map((f) => f.periodo ?? 'Sin periodo'))]
        .map((nombre) => {
            const filasGrupo = visibles.filter(
                (f) => (f.periodo ?? 'Sin periodo') === nombre,
            );
            return {
                nombre,
                filas: filasGrupo,
                ultima: Math.max(...filasGrupo.map(marcaTiempo)),
            };
        })
        .sort((a, b) => b.ultima - a.ultima);

    const aprobadas = visibles.filter((f) => (porcentajeFila(f) ?? -1) >= NOTA_MINIMA_APROBACION).length;
    const promedioGeneral = promedio(visibles);

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1600px] min-h-full space-y-5 p-3 sm:p-6">
            {cargando ? (
                <p role="status" className="text-sm text-muted-foreground">Cargando tu historial...</p>
            ) : error ? (
                <Alerta
                    tono="error"
                    titulo="No se pudo cargar tu historial"
                    accion={
                        <button type="button" onClick={() => void recargar()} className="inline-flex items-center gap-2 text-sm font-semibold text-red-900 dark:text-red-100 underline underline-offset-2">
                            <RefreshCw className="size-4" aria-hidden="true" />Intentar de nuevo
                        </button>
                    }
                >
                    {error}
                </Alerta>
            ) : filas.length === 0 ? (
                <section className="rounded-xl border border-dashed border-input bg-card px-6 py-12 text-center">
                    <History className="mx-auto size-9 text-muted-foreground" aria-hidden="true" />
                    <h2 className="mt-3 text-sm font-semibold text-foreground">Tu historial está vacío</h2>
                    <p className="mt-1 text-sm text-muted-foreground">Aquí aparecerán tus evaluaciones cuando el docente publique los resultados.</p>
                </section>
            ) : (
                <>
                    <section aria-label="Resumen del historial" className="grid gap-3 @min-[440px]:grid-cols-2 @min-[800px]:grid-cols-3">
                        <Card className="p-5">
                            <p className="text-xs font-medium text-muted-foreground">Total de evaluaciones</p>
                            <p className="mt-1 text-3xl font-semibold text-blue-600 dark:text-blue-400">{visibles.length}</p>
                        </Card>
                        <Card className="p-5">
                            <p className="text-xs font-medium text-muted-foreground">Aprobadas</p>
                            <p className="mt-1 text-3xl font-semibold text-emerald-600 dark:text-emerald-400">{aprobadas}</p>
                            <p className="text-[11px] text-muted-foreground">Desde {NOTA_MINIMA_APROBACION}/100</p>
                        </Card>
                        <Card className="p-5">
                            <p className="text-xs font-medium text-muted-foreground">Promedio histórico</p>
                            <p className="mt-1 text-3xl font-semibold text-violet-600 dark:text-violet-400">{promedioGeneral === null ? '—' : `${promedioGeneral}/100`}</p>
                        </Card>
                    </section>

                    {/* Filtros. */}
                    <div className="grid gap-3 @min-[480px]:flex @min-[480px]:flex-wrap @min-[480px]:gap-4">
                        <label className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                            Materia
                            <select value={materia} onChange={(e) => setMateria(e.target.value)} className="mt-1 block min-h-10 w-full @min-[480px]:w-44 rounded-lg border border-border bg-card px-2 text-sm font-normal normal-case text-foreground">
                                <option value="">Todas</option>
                                {materias.map((m) => <option key={m} value={m}>{m}</option>)}
                            </select>
                        </label>
                        <label className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                            Periodo
                            <select value={periodo} onChange={(e) => setPeriodo(e.target.value)} className="mt-1 block min-h-10 w-full @min-[480px]:w-36 rounded-lg border border-border bg-card px-2 text-sm font-normal normal-case text-foreground">
                                <option value="">Todos</option>
                                {periodos.map((p) => <option key={p} value={p}>{p}</option>)}
                            </select>
                        </label>
                    </div>

                    {visibles.length === 0 ? (
                        <p role="status" className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">No hay evaluaciones con esos filtros.</p>
                    ) : (
                        grupos.map((grupo) => (
                            <section key={grupo.nombre} aria-label={`Periodo ${grupo.nombre}`} className="space-y-2">
                                <div className="flex items-center gap-3 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                    <span>Periodo {grupo.nombre}</span>
                                    <span aria-hidden="true" className="h-px flex-1 bg-border" />
                                    <span className="normal-case">Promedio: <strong className="text-foreground">{promedio(grupo.filas) ?? '—'}/100</strong></span>
                                </div>
                                {/* Pantallas anchas: tabla. */}
                                <Card className="hidden overflow-hidden @min-[760px]:block">
                                    <table className="w-full text-left text-sm">
                                        <thead>
                                            <tr className="border-b border-border bg-muted text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                                                <th className="px-4 py-3">Evaluación</th>
                                                <th className="px-4 py-3">Materia</th>
                                                <th className="px-4 py-3">Calificación</th>
                                                <th className="px-4 py-3">Retroalimentación</th>
                                                <th className="px-4 py-3">Fecha</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {grupo.filas.map((fila) => (
                                                <tr key={fila.examen_id} className="border-b border-border last:border-0">
                                                    <td className="px-4 py-3 font-medium text-foreground">{fila.titulo ?? 'Evaluación'}</td>
                                                    <td className="px-4 py-3 text-muted-foreground">{fila.materia ?? '—'}</td>
                                                    <td className={`px-4 py-3 font-semibold ${claseColorNota(porcentajeFila(fila))}`}>
                                                        {formatoNumero(fila.nota_final)}<span className="font-normal text-muted-foreground">/{formatoNumero(fila.puntaje_total)}</span>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        {fila.retroalimentacion_disponible ? (
                                                            <Link href={ROUTES.estudiante.resultadoDetalle(fila.examen_id)} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100">
                                                                <Check className="size-3" aria-hidden="true" />Sí · ver
                                                            </Link>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">No</span>
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-muted-foreground">{fila.fecha_envio ? FORMATO_FECHA.format(new Date(fila.fecha_envio)) : '—'}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </Card>

                                {/* Pantallas angostas: una tarjeta por evaluación (sin deslizar). */}
                                <ul className="space-y-2 @min-[760px]:hidden">
                                    {grupo.filas.map((fila) => (
                                        <li key={fila.examen_id}>
                                            <Card className="p-4">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="min-w-0">
                                                        <p className="break-words text-sm font-semibold text-foreground">{fila.titulo ?? 'Evaluación'}</p>
                                                        <p className="text-xs text-muted-foreground">{fila.materia ?? '—'}</p>
                                                    </div>
                                                    <p className={`shrink-0 text-lg font-semibold ${claseColorNota(porcentajeFila(fila))}`}>
                                                        {formatoNumero(fila.nota_final)}<span className="text-xs font-normal text-muted-foreground">/{formatoNumero(fila.puntaje_total)}</span>
                                                    </p>
                                                </div>
                                                <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3 text-xs text-muted-foreground">
                                                    <span>{fila.fecha_envio ? FORMATO_FECHA.format(new Date(fila.fecha_envio)) : '—'}</span>
                                                    {fila.retroalimentacion_disponible ? (
                                                        <Link href={ROUTES.estudiante.resultadoDetalle(fila.examen_id)} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-medium text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300">
                                                            <Check className="size-3" aria-hidden="true" />Ver retroalimentación
                                                        </Link>
                                                    ) : (
                                                        <Link href={ROUTES.estudiante.resultadoDetalle(fila.examen_id)} className="font-medium text-primary hover:underline">Ver detalle</Link>
                                                    )}
                                                </div>
                                            </Card>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        ))
                    )}
                </>
            )}
        </main>
    );
}
