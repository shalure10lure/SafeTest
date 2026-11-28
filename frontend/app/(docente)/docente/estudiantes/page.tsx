
"use client";

import { useEffect, useState } from "react";
import axios from "axios";

import {
  AlertCircle,
  Info,
  RefreshCw,
  Users,
} from "lucide-react";

import { useParalelos } from "@/features/paralelos/hooks/useParalelos";

import { paraleloEstudiantesService } from "@/features/paralelos/services/paralelo-estudiantes.service";

interface FilaEstudiante {
  estudiante_id: number;
  nombre_completo: string;
  correo_institucional: string;

  paralelo_id: number;
  nombre_paralelo: string;
  materia: string | null;
}

function obtenerMensajeError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const mensaje = error.response?.data?.message;

    if (typeof mensaje === "string") {
      return mensaje;
    }

    if (Array.isArray(mensaje)) {
      return mensaje.join(", ");
    }
  }

  return "No se pudieron consultar los estudiantes.";
}

function nombreCompletoParalelo(
  materia: string | null,
  paralelo: string,
): string {
  return materia
    ? `${materia} · ${paralelo}`
    : paralelo;
}

export default function MisEstudiantesPage() {
  // Reutilizamos los paralelos que ya carga SafeTest.
  const { paralelos } = useParalelos();

  const [estudiantes, setEstudiantes] = useState<
    FilaEstudiante[]
  >([]);

  const [paraleloSeleccionado, setParaleloSeleccionado] =
    useState("todos");

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [reintento, setReintento] = useState(0);

  // Una clave estable para volver a consultar
  // cuando cambien los paralelos del docente.
  const idsParalelos = paralelos
    .map((paralelo) => paralelo.paralelo_id)
    .sort((a, b) => a - b)
    .join(",");

  useEffect(() => {
    let activo = true;

    async function cargarEstudiantes() {
      setCargando(true);
      setError("");

      if (!idsParalelos) {
        setEstudiantes([]);
        setCargando(false);
        return;
      }

      try {
        const ids = idsParalelos
          .split(",")
          .map(Number);

        // Reutilizamos el endpoint seguro
        // que construimos en HU-06.
        const respuestas = await Promise.all(
          ids.map((id) =>
            paraleloEstudiantesService.listar(id),
          ),
        );

        // Convertir los resultados de varios paralelos
        // en una única tabla general.
        const filas: FilaEstudiante[] =
          respuestas.flatMap((respuesta) =>
            respuesta.estudiantes.map((estudiante) => ({
              estudiante_id: estudiante.estudiante_id,
              nombre_completo:
                estudiante.nombre_completo,
              correo_institucional:
                estudiante.correo_institucional,

              paralelo_id:
                respuesta.paralelo.paralelo_id,
              nombre_paralelo:
                respuesta.paralelo.nombre,
              materia:
                respuesta.paralelo.materia,
            })),
          );

        // Agrupar visualmente por materia y paralelo.
        filas.sort((a, b) => {
          const paraleloA = nombreCompletoParalelo(
            a.materia,
            a.nombre_paralelo,
          );

          const paraleloB = nombreCompletoParalelo(
            b.materia,
            b.nombre_paralelo,
          );

          const comparacionParalelos =
            paraleloA.localeCompare(
              paraleloB,
              "es",
            );

          if (comparacionParalelos !== 0) {
            return comparacionParalelos;
          }

          return a.nombre_completo.localeCompare(
            b.nombre_completo,
            "es",
          );
        });

        if (activo) {
          setEstudiantes(filas);
        }
      } catch (err) {
        if (activo) {
          setEstudiantes([]);
          setError(obtenerMensajeError(err));
        }
      } finally {
        if (activo) {
          setCargando(false);
        }
      }
    }

    void cargarEstudiantes();

    return () => {
      activo = false;
    };
  }, [idsParalelos, reintento]);

  // Filtrar la tabla sin volver a llamar al backend.
  const estudiantesFiltrados =
    paraleloSeleccionado === "todos"
      ? estudiantes
      : estudiantes.filter(
        (estudiante) =>
          estudiante.paralelo_id ===
          Number(paraleloSeleccionado),
      );

  return (
    <main className="@container mx-auto min-h-full w-full
    min-w-0 max-w-7xl space-y-5 p-3 sm:p-6">
      {/* INFORMACIÓN Y FILTRO */}
      <section className="flex flex-col gap-3
    rounded-xl border border-border bg-card p-4
    @min-[640px]:flex-row
    @min-[640px]:items-center
    @min-[640px]:justify-between">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Info
            size={16}
            className="shrink-0 text-primary"
          />

          <span>
            Solo estudiantes asociados a tus paralelos.
          </span>
        </div>

        <div className="flex items-center gap-2">
          <label
            htmlFor="filtro-paralelo"
            className="sr-only"
          >
            Filtrar por paralelo
          </label>

          <select
            id="filtro-paralelo"
            value={paraleloSeleccionado}
            onChange={(event) =>
              setParaleloSeleccionado(
                event.target.value,
              )
            }
            className="min-h-11 w-full min-w-0 max-w-full
    rounded-lg border border-input bg-card px-3 py-2.5
    text-sm text-foreground outline-none
    focus:border-ring focus:ring-2 focus:ring-ring/20"
          >
            <option value="todos">
              Todos mis paralelos
            </option>

            {paralelos.map((paralelo) => (
              <option
                key={paralelo.paralelo_id}
                value={paralelo.paralelo_id}
              >
                {nombreCompletoParalelo(
                  paralelo.materia?.nombre ?? null,
                  paralelo.nombre_paralelo,
                )}
              </option>
            ))}
          </select>
        </div>
      </section>

      {/* ERROR AL CONSULTAR */}
      {error && (
        <section
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-5"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              size={20}
              className="shrink-0 text-red-600"
            />

            <p className="text-sm text-red-700">
              {error}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              setReintento((actual) => actual + 1)
            }
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-card px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
          >
            <RefreshCw size={15} />
            Reintentar
          </button>
        </section>
      )}

      {/* TARJETAS PARA PANTALLAS ESTRECHAS */}
      {!error && (
        <section className="space-y-3 @min-[700px]:hidden">

          {cargando && (
            <p
              role="status"
              className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground"
            >
              Cargando estudiantes...
            </p>
          )}

          {!cargando &&
            estudiantesFiltrados.map((estudiante) => (
              <article
                key={`${estudiante.paralelo_id}-${estudiante.estudiante_id}`}
                className="min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm"
              >
                <div className="flex items-start gap-3">

                  <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-secondary font-semibold text-primary">
                    {estudiante.nombre_completo
                      .trim()
                      .charAt(0)
                      .toUpperCase() || '?'}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h2 className="break-words font-semibold text-foreground">
                      {estudiante.nombre_completo}
                    </h2>

                    <p className="mt-1 break-all text-xs text-muted-foreground">
                      {estudiante.correo_institucional}
                    </p>
                  </div>

                </div>

                <div className="mt-4 border-t border-border pt-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Paralelo
                  </p>

                  <p className="mt-1 break-words text-sm text-foreground">
                    {nombreCompletoParalelo(
                      estudiante.materia,
                      estudiante.nombre_paralelo,
                    )}
                  </p>
                </div>

              </article>
            ))}

          {!cargando && estudiantesFiltrados.length === 0 && (
            <div className="rounded-xl border border-dashed border-border bg-card p-6 text-center">

              <Users
                size={36}
                className="mx-auto text-muted-foreground"
                aria-hidden="true"
              />

              <p className="mt-3 font-medium text-foreground">
                No hay estudiantes para mostrar
              </p>

              <p className="mt-1 text-sm text-muted-foreground">
                {paraleloSeleccionado === 'todos'
                  ? 'Los estudiantes aparecerán cuando acepten invitaciones a tus paralelos.'
                  : 'Este paralelo todavía no tiene estudiantes inscritos.'}
              </p>

            </div>
          )}

        </section>
      )}


      {/* TABLA */}
      {!error && (
        <section className="hidden overflow-hidden rounded-xl
    border border-border bg-card shadow-sm
    @min-[700px]:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border bg-muted">
                <tr className="text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-5 py-4 font-semibold">
                    Estudiante
                  </th>

                  <th className="px-5 py-4 font-semibold">
                    Correo
                  </th>

                  <th className="px-5 py-4 font-semibold">
                    Paralelo
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {/* CARGANDO */}
                {cargando && (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-6 py-12 text-center text-muted-foreground"
                    >
                      Cargando estudiantes...
                    </td>
                  </tr>
                )}

                {/* FILAS REALES */}
                {!cargando &&
                  estudiantesFiltrados.map(
                    (estudiante) => (
                      <tr
                        key={`${estudiante.paralelo_id}-${estudiante.estudiante_id}`}
                        className="transition hover:bg-muted"
                      >
                        <td className="px-5 py-4 font-medium text-foreground">
                          {estudiante.nombre_completo}
                        </td>

                        <td className="px-5 py-4 text-muted-foreground">
                          {estudiante.correo_institucional}
                        </td>

                        <td className="px-5 py-4 text-foreground">
                          {nombreCompletoParalelo(
                            estudiante.materia,
                            estudiante.nombre_paralelo,
                          )}
                        </td>
                      </tr>
                    ),
                  )}

                {/* SIN ESTUDIANTES */}
                {!cargando &&
                  estudiantesFiltrados.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="px-6 py-14 text-center"
                      >
                        <Users
                          size={36}
                          className="mx-auto text-slate-300"
                        />

                        <p className="mt-3 font-medium text-foreground">
                          No hay estudiantes para mostrar
                        </p>

                        <p className="mt-1 text-sm text-muted-foreground">
                          {paraleloSeleccionado ===
                            "todos"
                            ? "Los estudiantes aparecerán cuando acepten invitaciones a tus paralelos."
                            : "Este paralelo todavía no tiene estudiantes inscritos."}
                        </p>
                      </td>
                    </tr>
                  )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
