'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import Link from 'next/link';

import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_INPUT } from '@/components/ui/form-styles';
import {
    ACCIONES_FILA,
    BTN_EDITAR,
    BTN_PELIGRO,
    FILA,
    TABLA,
    TABLA_HEAD,
    TD,
    TD_ACCIONES,
    TH,
    TH_ACCIONES,
} from '@/components/ui/tabla-estilos';
import { temasService } from '@/features/temas/services/temas.service';
import { materiasService } from '@/features/materias/services/materias.service';
import { mensajeDeError } from '@/features/evaluaciones/mensaje-error';
import type { Tema } from '@/features/temas/types';
import type { Materia } from '@/features/materias/types';

export default function TemasPage() {
    const [temas, setTemas] = useState<Tema[]>([]);
    const [materias, setMaterias] = useState<Materia[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [eliminandoId, setEliminandoId] = useState<number | null>(null);
    const [errorEliminacion, setErrorEliminacion] = useState<string | null>(null);
    const [temaPendienteEliminar, setTemaPendienteEliminar] = useState<Tema | null>(null);
    const [filtroMateria, setFiltroMateria] = useState('todas');
    const [busqueda, setBusqueda] = useState('');

    const cargarDatos = useCallback(async () => {
        try {
            setCargando(true);
            setError(null);

            const [temasObtenidos, materiasObtenidas] =
                await Promise.all([
                    temasService.getAll(),
                    materiasService.getAll(),
                ]);

            setTemas(temasObtenidos);
            setMaterias(materiasObtenidas.filter((materia) => materia.activo));
        } catch {
            setError('No se pudieron cargar los temas. Comprueba tu sesión y la conexión con el servidor.');
        } finally {
            setCargando(false);
        }
    }, []);

    useEffect(() => {
        void cargarDatos();
    }, [cargarDatos]);

    async function eliminarTema() {
        const tema = temaPendienteEliminar;

        if (!tema) return;

        try {
            setEliminandoId(tema.tema_id);
            setErrorEliminacion(null);

            await temasService.remove(tema.tema_id);

            setTemas((actuales) =>
                actuales.filter((item) => item.tema_id !== tema.tema_id),
            );
        } catch (err) {
            setErrorEliminacion(
                mensajeDeError(err, 'No se pudo eliminar el tema.'),
            );
        } finally {
            setEliminandoId(null);
            setTemaPendienteEliminar(null);
        }
    }

    const temasFiltrados = useMemo(() => {
        const q = busqueda.trim().toLowerCase();
        return temas.filter(
            (tema) =>
                (filtroMateria === 'todas' || tema.materia_id === Number(filtroMateria)) &&
                (!q || tema.nombre_tema.toLowerCase().includes(q)),
        );
    }, [temas, filtroMateria, busqueda]);
    const hayFiltros = filtroMateria !== 'todas' || busqueda.trim() !== '';

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-7xl space-y-5 p-3 sm:p-6">
            <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                    <h1 className="text-2xl font-bold text-foreground">
                        Gestión de temas
                    </h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Organiza los temas de tus materias.
                    </p>
                </div>

                <Link
                    href="/docente/temas/nueva"
                    className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2.5 text-center text-sm font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
                >
                    Crear tema
                </Link>
            </header>

            <section className="grid grid-cols-1 gap-4 @min-[440px]:grid-cols-2">
                <div className="rounded-xl border border-border bg-card p-5">
                    <p className="text-sm text-muted-foreground">Temas registrados</p>
                    <p className="mt-2 text-3xl font-bold text-foreground">
                        {temas.length}
                    </p>
                </div>

                <div className="rounded-xl border border-border bg-card p-5">
                    <p className="text-sm text-muted-foreground">Materias activas</p>
                    <p className="mt-2 text-3xl font-bold text-foreground">
                        {materias.length}
                    </p>
                </div>
            </section>

            {error && (
                <div
                    role="alert"
                    className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300"
                >
                    {error}
                    <button
                        type="button"
                        onClick={() => void cargarDatos()}
                        className="ml-2 font-semibold underline"
                    >
                        Reintentar
                    </button>
                </div>
            )}

            {errorEliminacion && (
                <div
                    role="alert"
                    className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300"
                >
                    {errorEliminacion}
                    <button
                        type="button"
                        onClick={() => setErrorEliminacion(null)}
                        className="ml-2 font-semibold underline"
                    >
                        Cerrar
                    </button>
                </div>
            )}

            <section className="overflow-hidden rounded-xl border border-border bg-card">
                <div className="flex flex-col gap-3 border-b border-border px-5 py-4 @min-[640px]:flex-row @min-[640px]:items-center @min-[640px]:justify-between">
                    <h2 className="font-semibold text-foreground">
                        Mis temas{' '}
                        <span className="text-sm font-normal text-muted-foreground">
                            ({temasFiltrados.length}
                            {hayFiltros ? ` de ${temas.length}` : ''})
                        </span>
                    </h2>

                    <div className="flex flex-col gap-2 @min-[480px]:flex-row">
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                            <input
                                type="search"
                                value={busqueda}
                                onChange={(e) => setBusqueda(e.target.value)}
                                placeholder="Buscar tema"
                                aria-label="Buscar tema por nombre"
                                className={`${FORM_INPUT} pl-9 @min-[480px]:w-56`}
                            />
                        </div>
                        <select
                            value={filtroMateria}
                            onChange={(e) => setFiltroMateria(e.target.value)}
                            aria-label="Filtrar por materia"
                            className={`${FORM_INPUT} @min-[480px]:w-56`}
                        >
                            <option value="todas">Todas las materias</option>
                            {materias.map((m) => (
                                <option key={m.materia_id} value={m.materia_id}>
                                    {m.nombre}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>

                {cargando ? (
                    <p className="p-5 text-sm text-muted-foreground">
                        Cargando temas...
                    </p>
                ) : temas.length === 0 ? (
                    <div className="p-8 text-center">
                        <p className="font-medium text-foreground">
                            Todavía no tienes temas registrados.
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Crea un tema y asígnalo a una de tus materias activas.
                        </p>
                    </div>
                ) : temasFiltrados.length === 0 ? (
                    <div className="p-8 text-center">
                        <p className="font-medium text-foreground">Ningún tema coincide con el filtro.</p>
                        <button
                            type="button"
                            onClick={() => {
                                setFiltroMateria('todas');
                                setBusqueda('');
                            }}
                            className="mt-2 text-sm font-medium text-primary hover:underline"
                        >
                            Quitar filtros
                        </button>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className={TABLA}>
                            <thead className={TABLA_HEAD}>
                                <tr>
                                    <th className={TH}>Tema</th>
                                    <th className={TH}>Materia</th>
                                    <th className={TH_ACCIONES}>Acciones</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-border">
                                {temasFiltrados.map((tema) => {
                                    const materia = materias.find(
                                        (item) => item.materia_id === tema.materia_id,
                                    );

                                    return (
                                        <tr key={tema.tema_id} className={FILA}>
                                            <td className={`${TD} font-medium text-foreground`}>
                                                {tema.nombre_tema}
                                            </td>
                                            <td className={`${TD} text-muted-foreground`}>
                                                {materia?.nombre ?? `Materia ${tema.materia_id}`}
                                            </td>
                                            <td className={TD_ACCIONES}>
                                                <div className={ACCIONES_FILA}>
                                                    <Link
                                                        href={ROUTES.docente.temaEditar(tema.tema_id)}
                                                        className={BTN_EDITAR}
                                                    >
                                                        <Pencil className="size-3.5" aria-hidden="true" />
                                                        Editar
                                                    </Link>

                                                    <button
                                                        type="button"   
                                                        onClick={() => setTemaPendienteEliminar(tema)}
                                                        disabled={eliminandoId === tema.tema_id}
                                                        className={BTN_PELIGRO}
                                                    >
                                                        <Trash2 className="size-3.5" aria-hidden="true" />
                                                        {eliminandoId === tema.tema_id
                                                            ? 'Eliminando...'
                                                            : 'Eliminar'}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}
            </section>
            <ConfirmDialog
                abierto={temaPendienteEliminar !== null}
                titulo="¿Eliminar tema?"
                textoConfirmar="Eliminar tema"
                varianteConfirmar="destructiva"
                onConfirmar={() => void eliminarTema()}
                onCancelar={() => setTemaPendienteEliminar(null)}
                procesando={eliminandoId !== null}
            >
                <p>
                    ¿Estás seguro de que deseas eliminar el tema
                    {' "'}{temaPendienteEliminar?.nombre_tema}{'"'}?
                </p>
                <p>Esta acción no se puede deshacer.</p>
            </ConfirmDialog>
        </main>
    );
}

