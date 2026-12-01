'use client';

import { useCallback, useEffect, useState } from 'react';
import { ROUTES } from '@/constants/routes';
import Link from 'next/link';

import ConfirmDialog from '@/components/ui/ConfirmDialog';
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
                    className="rounded-lg bg-primary px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-primary/90"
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
                <div className="border-b border-border px-5 py-4">
                    <h2 className="font-semibold text-foreground">
                        Mis temas
                    </h2>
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
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-muted text-muted-foreground">
                                <tr>
                                    <th className="px-5 py-3 font-medium">Tema</th>
                                    <th className="px-5 py-3 font-medium">Materia</th>
                                    <th className="px-5 py-3 text-right font-medium">Acciones</th>
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-border">
                                {temas.map((tema) => {
                                    const materia = materias.find(
                                        (item) => item.materia_id === tema.materia_id,
                                    );

                                    return (
                                        <tr key={tema.tema_id}>
                                            <td className="px-5 py-4 font-medium text-foreground">
                                                {tema.nombre_tema}
                                            </td>
                                            <td className="px-5 py-4 text-muted-foreground">
                                                {materia?.nombre ?? `Materia ${tema.materia_id}`}
                                            </td>
                                            <td className="px-5 py-4 text-right">
                                                <div className="flex justify-end gap-4">
                                                    <Link
                                                        href={ROUTES.docente.temaEditar(tema.tema_id)}
                                                        className="font-medium text-primary hover:underline"
                                                    >
                                                        Editar
                                                    </Link>

                                                    <button
                                                        type="button"   
                                                        onClick={() => setTemaPendienteEliminar(tema)}
                                                        disabled={eliminandoId === tema.tema_id}
                                                        className="font-medium text-red-700 dark:text-red-300 hover:underline disabled:cursor-not-allowed disabled:opacity-60"
                                                    >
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

