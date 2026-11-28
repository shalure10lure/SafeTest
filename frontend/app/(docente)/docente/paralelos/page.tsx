
'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';

import { useParalelos } from '@/features/paralelos/hooks/useParalelos';
import ParaleloList from '@/features/paralelos/components/ParaleloList';

export default function ParalelosPage() {
  const {
    paralelos,
    cargando,
    error,
  } = useParalelos();

  return (
    <main className="mx-auto w-full min-w-0 max-w-7xl space-y-5 p-3 sm:p-6">

      {/* Encabezado responsive */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            Mis paralelos
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Administra los grupos asociados a tus materias y periodos.
          </p>
        </div>

        <Link
          href="/docente/paralelos/nuevo"
          className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 sm:w-auto"
        >
          <Plus className="size-4" aria-hidden="true" />
          Crear paralelo
        </Link>

      </div>

      {/* Listado responsive */}
      <ParaleloList
        paralelos={paralelos}
        cargando={cargando}
        error={error}
      />

    </main>
  );
}
