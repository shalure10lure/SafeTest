'use client';

import Link from 'next/link';

import Alerta from '@/components/ui/Alerta';
import RoleGuard from '@/features/auth/components/RoleGuard';
import { MateriaList } from '@/features/materias/components/MateriaList';
import { useMaterias } from '@/features/materias/hooks/useMaterias';

export default function MisMateriasPage() {
    const { materias, isLoading, error, refetch } = useMaterias();

    return (
        <RoleGuard rolPermitido="docente">
            <main className="mx-auto w-full min-w-0 max-w-7xl
    space-y-5 p-3 sm:p-6">
                <div className="flex flex-col gap-3
    sm:flex-row sm:items-start sm:justify-between">
                    <div>
                        <h1 className="text-xl font-semibold">Mis materias</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Estas materias solo son visibles para ti.
                        </p>
                    </div>
                    <Link
                        href="/docente/materias/nueva"
                        className="inline-flex min-h-11 w-full items-center
    justify-center rounded-lg bg-primary px-4 py-2.5
    text-sm font-medium text-primary-foreground shadow-sm
    transition-colors hover:bg-primary/90 sm:w-auto"
                    >
                        + Nueva materia
                    </Link>
                </div>

                {isLoading && <p className="text-sm text-muted-foreground">Cargando materias...</p>}
                {error && (
                    <Alerta
                        tono="error"
                        titulo="No se pudieron cargar las materias"
                        accion={
                            <button
                                type="button"
                                onClick={() => void refetch()}
                                className="rounded-lg border border-red-200 dark:border-red-800 bg-card px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50"
                            >
                                Reintentar
                            </button>
                        }
                    >
                        Revisa tu conexión e inténtalo de nuevo.
                    </Alerta>
                )}
                {!isLoading && !error && (
                    <MateriaList materias={materias} onCambio={() => void refetch()} />
                )}
            </main>
        </RoleGuard>
    );
}


