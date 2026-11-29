"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import axios from "axios";
import {
  ArrowLeft,
  CheckCircle2,
  X,
} from "lucide-react";

import { useAuth } from "@/features/auth/hooks/useAuth";

import {
  estudianteInvitacionesService,
  type InvitacionEstudiante,
} from "@/features/invitacion/services/estudiante-invitaciones.service";

// Fecha corta (ej. 02 sep 2026) en la zona horaria de Bolivia.
const FORMATO_FECHA = new Intl.DateTimeFormat("es-BO", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/La_Paz",
});

// Botones: el principal es verde (como en el resto del panel) y el secundario lleva borde.
const BOTON_PRINCIPAL =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const BOTON_SECUNDARIO =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-card px-5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

function obtenerError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const mensaje = error.response?.data?.message;
    if (typeof mensaje === "string") return mensaje;
    if (Array.isArray(mensaje)) return mensaje.join(", ");
  }
  return "No se pudo completar la operación.";
}

export default function DetalleInvitacionPage() {
  const params = useParams<{ id: string }>();
  const invitacionId = Number(params.id);

  const { usuario, isInitializing } = useAuth();

  const [invitacion, setInvitacion] =
    useState<InvitacionEstudiante | null>(null);

  const [cargando, setCargando] = useState(true);
  const [confirmar, setConfirmar] = useState(false);
  const [aceptando, setAceptando] = useState(false);
  const [aceptada, setAceptada] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isInitializing) return;

    if (
      usuario?.tipo !== "estudiante" ||
      !Number.isSafeInteger(invitacionId) ||
      invitacionId <= 0
    ) {
      setError("La invitación no es válida.");
      setCargando(false);
      return;
    }

    let activo = true;

    estudianteInvitacionesService
      .listar()
      .then((lista) => {
        if (!activo) return;

        const encontrada = lista.find(
          (item) => item.invitacion_id === invitacionId,
        );

        if (encontrada) {
          setInvitacion(encontrada);
        } else {
          setError("No encontramos esta invitación.");
        }
      })
      .catch((err) => {
        if (activo) setError(obtenerError(err));
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [
    invitacionId,
    isInitializing,
    usuario?.id,
    usuario?.tipo,
  ]);

  async function aceptar() {
    if (!invitacion || aceptando || aceptada) return;

    setAceptando(true);
    setError("");

    try {
      await estudianteInvitacionesService.aceptar(
        invitacion.invitacion_id,
      );

      setConfirmar(false);
      setAceptada(true);
    } catch (err) {
      setError(obtenerError(err));
      setConfirmar(false);
    } finally {
      setAceptando(false);
    }
  }

  if (isInitializing || cargando) {
    return (
      <main className="p-6 text-sm text-muted-foreground">
        Consultando invitación...
      </main>
    );
  }

  if (error && !invitacion) {
    return (
      <main className="space-y-4 p-6">
        <p role="alert" className="text-red-600 dark:text-red-400">
          {error}
        </p>
        <Link
          href="/estudiante/invitaciones"
          className="font-medium text-blue-600 dark:text-blue-400"
        >
          Volver a invitaciones
        </Link>
      </main>
    );
  }

  if (!invitacion) return null;

  if (aceptada) {
    return (
      <main className="flex min-h-[70vh] items-center justify-center p-6">
        <div className="max-w-md text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/40">
            <CheckCircle2
              size={40}
              className="text-emerald-600 dark:text-emerald-400"
            />
          </div>

          <h1 className="mt-6 text-2xl font-bold text-foreground">
            ¡Invitación aceptada!
          </h1>

          <p className="mt-3 text-sm text-muted-foreground">
            Ahora formas parte de{" "}
            <strong>{invitacion.paralelo.nombre}</strong>.
          </p>

          <p className="mt-1 text-sm text-muted-foreground">
            {invitacion.paralelo.materia}
          </p>

          <div className="mt-7 flex flex-col gap-3">
            <Link
              href="/estudiante/paralelos"
              className={`${BOTON_PRINCIPAL} w-full`}
            >
              Ir a mis paralelos
            </Link>

            <Link
              href="/estudiante/invitaciones"
              className="rounded-lg border border-border px-5 py-3 font-medium text-foreground"
            >
              Volver a invitaciones
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const pendiente = invitacion.estado === "pendiente";
  const aceptadaYa = invitacion.estado === "aceptada";
  // Letra del avatar: inicial de la materia.
  const inicial = (invitacion.paralelo.materia ?? "I").trim().charAt(0).toUpperCase();

  return (
    <main className="@container mx-auto w-full min-w-0 max-w-[1600px] min-h-full space-y-5 p-3 sm:p-6">
      <Link
        href="/estudiante/invitaciones"
        className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Volver a invitaciones
      </Link>

      <section className="w-full min-w-0 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
        {/* Encabezado: avatar, materia, estado y fecha de recepción. */}
        <div className="flex flex-wrap items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-lg font-bold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
          >
            {inicial}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="break-words text-xl font-semibold text-foreground">
                {invitacion.paralelo.materia ?? "Invitación"}
              </h1>

              <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                pendiente
                  ? "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                  : aceptadaYa
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                    : "border-border bg-muted text-muted-foreground"
              }`}>
                {pendiente ? "Pendiente" : aceptadaYa ? "Aceptada" : "Vencida"}
              </span>
            </div>

            <p className="mt-0.5 text-xs text-muted-foreground">
              Recibida el {FORMATO_FECHA.format(new Date(invitacion.fecha_creacion))}
            </p>
          </div>
        </div>

        {/* Datos del paralelo, con la barra lateral del diseño. */}
        <dl className="mt-6 grid gap-4 @min-[480px]:grid-cols-2 @min-[900px]:grid-cols-4">
          {[
            ["Materia", invitacion.paralelo.materia],
            ["Paralelo", invitacion.paralelo.nombre],
            ["Docente", invitacion.paralelo.docente],
            ["Periodo", invitacion.paralelo.periodo],
          ].map(([etiqueta, valor]) => (
            <div
              key={etiqueta}
              className="min-w-0 border-l-2 border-emerald-200 pl-3 dark:border-emerald-800"
            >
              <dt className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                {etiqueta}
              </dt>
              <dd className="mt-1 break-words text-sm font-semibold text-foreground">
                {valor ?? "—"}
              </dd>
            </div>
          ))}
        </dl>

        {/* Mensaje según el estado de la invitación. */}
        {pendiente && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
            Has sido invitado a formar parte de este paralelo.
          </p>
        )}
        {aceptadaYa && (
          <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-100">
            Ya formas parte del {invitacion.paralelo.nombre}.
          </p>
        )}
        {!pendiente && !aceptadaYa && (
          <p className="mt-6 rounded-lg bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
            Esta invitación venció el {FORMATO_FECHA.format(new Date(invitacion.fecha_expiracion))}. Pide una nueva a tu docente.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          >
            {error}
          </p>
        )}

        {/* Acciones: cambian según el estado. */}
        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
          {pendiente ? (
            <>
              <Link href="/estudiante/invitaciones" className={BOTON_SECUNDARIO}>
                Ahora no
              </Link>
              <button
                type="button"
                onClick={() => setConfirmar(true)}
                className={BOTON_PRINCIPAL}
              >
                Aceptar invitación
              </button>
            </>
          ) : aceptadaYa ? (
            <Link href="/estudiante/paralelos" className={BOTON_PRINCIPAL}>
              Ir a mis paralelos
            </Link>
          ) : (
            <Link href="/estudiante/invitaciones" className={BOTON_SECUNDARIO}>
              Volver a invitaciones
            </Link>
          )}
        </div>
      </section>

      {/* MODAL DE CONFIRMACIÓN */}
      {confirmar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-3">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-confirmacion"
            className="w-full max-w-sm max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl bg-card shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-border p-5">
              <div>
                <h2
                  id="titulo-confirmacion"
                  className="font-semibold text-foreground"
                >
                  ¿Aceptar invitación?
                </h2>

                <p className="mt-2 text-sm text-muted-foreground">
                  Te incorporarás a{" "}
                  {invitacion.paralelo.materia} —
                  {" "}{invitacion.paralelo.nombre}.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setConfirmar(false)}
                disabled={aceptando}
                aria-label="Cerrar"
                className="text-muted-foreground"
              >
                <X size={19} />
              </button>
            </div>

            <p className="p-5 text-sm text-muted-foreground">
              Docente: {invitacion.paralelo.docente ?? "—"}
              <br />
              Periodo: {invitacion.paralelo.periodo ?? "—"}
            </p>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end border-t border-border p-4">
              <button
                type="button"
                onClick={() => setConfirmar(false)}
                disabled={aceptando}
                className="rounded-lg border border-border px-4 py-2 text-sm"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={aceptar}
                disabled={aceptando}
                className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {aceptando ? "Aceptando..." : "Aceptar"}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}


