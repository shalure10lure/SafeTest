'use client';

import Link from 'next/link';

import type { Paralelo } from '../types';

interface Props {
  paralelos: Paralelo[];
  cargando: boolean;
  error: string;
}

export default function ParaleloList({
  paralelos,
  cargando,
  error,
}: Props) {
  if (cargando) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Cargando paralelos...
      </p>
    );
  }

  return (
    <div className="@container min-w-0 space-y-4">
      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      )}

      <div className="grid gap-3 @min-[900px]:hidden">
        {paralelos.length === 0 && (
          <p className="rounded-xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
            Todavía no tienes paralelos registrados. Crea tu primer paralelo para comenzar.
          </p>
        )}
        {paralelos.map((paralelo) => (
          <article key={paralelo.paralelo_id} className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h2 className="min-w-0 break-words font-semibold">{paralelo.nombre_paralelo}</h2>
              <span className="rounded-full bg-success-background px-3 py-1 text-xs font-medium text-success">Registrado</span>
            </div>
            <dl className="mt-3 grid gap-2 text-sm">
              <div className="min-w-0"><dt className="text-xs text-muted-foreground">Materia</dt><dd className="break-words">{paralelo.materia?.nombre ?? 'Sin información'}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Periodo</dt><dd>{paralelo.semestre?.gestion ?? 'Sin información'}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Estudiantes</dt><dd>{paralelo.inscripciones?.length ?? '—'}</dd></div>
            </dl>
            <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
              <Link href={`/docente/paralelos/${paralelo.paralelo_id}`} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">Ver detalle</Link>
              <Link href={`/docente/paralelos/${paralelo.paralelo_id}/editar`} className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm font-medium text-primary hover:bg-secondary">Editar</Link>
            </div>
          </article>
        ))}
      </div>
      <div className="hidden overflow-x-auto rounded-xl border border-border bg-card shadow-sm @min-[900px]:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-5 py-4">Paralelo</th>
              <th className="px-5 py-4">Materia</th>
              <th className="px-5 py-4">Periodo</th>
              <th className="px-5 py-4">Estudiantes</th>
              <th className="px-5 py-4">Estado</th>
              <th className="px-5 py-4">Acciones</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {paralelos.map((paralelo) => (
              <tr
                key={paralelo.paralelo_id}
                className="hover:bg-muted"
              >
                <td className="px-5 py-4 font-medium text-foreground">
                  {paralelo.nombre_paralelo}
                </td>

                <td className="px-5 py-4 text-muted-foreground">
                  {paralelo.materia?.nombre ?? 'Sin información'}
                </td>

                <td className="px-5 py-4 text-muted-foreground">
                  {paralelo.semestre?.gestion ?? 'Sin información'}
                </td>

                <td className="px-5 py-4 text-muted-foreground">
                  {paralelo.inscripciones?.length ?? '—'}
                </td>

                <td className="px-5 py-4">
                  <span className="rounded-full bg-success-background px-3 py-1 text-xs font-medium text-success">
                    Registrado
                  </span>
                </td>


                <td className="px-5 py-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      href={`/docente/paralelos/${paralelo.paralelo_id}`}
                      className="font-medium text-primary hover:text-brand"
                    >
                      Ver detalle
                    </Link>

                    <Link
                      href={`/docente/paralelos/${paralelo.paralelo_id}/editar`}
                      className="font-medium text-primary hover:text-brand"
                    >
                      Editar
                    </Link>
                  </div>
                </td>

              </tr>
            ))}

            {paralelos.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-5 py-12 text-center text-muted-foreground"
                >
                  Todavía no tienes paralelos registrados.
                  <p className="mt-2">
                    Crea tu primer paralelo para comenzar.
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

