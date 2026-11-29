"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import axios from "axios";
import { Mail, RefreshCw } from "lucide-react";

import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  estudianteInvitacionesService,
  type InvitacionEstudiante,
} from "@/features/invitacion/services/estudiante-invitaciones.service";

function textoError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const mensaje = error.response?.data?.message;
    if (typeof mensaje === "string") return mensaje;
    if (Array.isArray(mensaje)) return mensaje.join(", ");
  }
  return "No se pudieron cargar tus invitaciones.";
}

function fechaCorta(fecha: string): string {
  return new Date(fecha).toLocaleDateString("es-BO");
}

export default function MisInvitacionesPage() {
  const { usuario, isInitializing } = useAuth();

  const [invitaciones, setInvitaciones] =
    useState<InvitacionEstudiante[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isInitializing) return;

    if (usuario?.tipo !== "estudiante") {
      setCargando(false);
      return;
    }

    let activo = true;

    estudianteInvitacionesService
      .listar()
      .then((datos) => {
        if (activo) setInvitaciones(datos);
      })
      .catch((err) => {
        if (activo) setError(textoError(err));
      })
      .finally(() => {
        if (activo) setCargando(false);
      });

    return () => {
      activo = false;
    };
  }, [isInitializing, usuario?.id, usuario?.tipo]);

  const pendientes = invitaciones.filter(
    (item) => item.estado === "pendiente",
  ).length;

  if (isInitializing || cargando) {
    return (
      <main className="p-6 text-sm text-muted-foreground">
        Cargando tus invitaciones...
      </main>
    );
  }

  return (
    <main className="@container mx-auto w-full min-w-0 max-w-[1600px] min-h-full space-y-5 p-3 sm:p-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">
          Invitaciones
        </h1>

        <p className="mt-1 text-sm text-muted-foreground">
          {pendientes === 0
            ? "No tienes invitaciones pendientes."
            : `Tienes ${pendientes} invitación(es) pendiente(s).`}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-5 text-sm text-amber-800 dark:text-amber-100"
        >
          <p className="font-semibold">
            No se pudo mostrar tu bandeja
          </p>
          <p className="mt-2">{error}</p>
          <p className="mt-2">
            Si todavía no verificaste tu correo, abre
            primero un enlace de invitación recibido
            en tu bandeja de entrada.
          </p>
        </div>
      )}

      {!error && (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <ul className="divide-y divide-border" aria-label="Invitaciones recibidas">
            {invitaciones.map((invitacion) => (
              <li key={invitacion.invitacion_id} className="grid min-w-0 gap-3 p-4 @min-[480px]:grid-cols-2 @min-[850px]:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto_auto] @min-[850px]:items-center hover:bg-muted/40">
                {[
                  ['Materia', invitacion.paralelo.materia ?? '—'],
                  ['Paralelo', invitacion.paralelo.nombre],
                  ['Docente', invitacion.paralelo.docente ?? '—'],
                  ['Periodo', invitacion.paralelo.periodo ?? '—'],
                ].map(([etiqueta, valor]) => (
                  <div key={etiqueta} className="min-w-0">
                    <p className="text-xs text-muted-foreground">{etiqueta}</p>
                    <p className="mt-1 break-words text-sm font-medium text-foreground">{valor}</p>
                  </div>
                ))}
                <div><span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${invitacion.estado === 'pendiente' ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300' : invitacion.estado === 'aceptada' ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : 'bg-muted text-muted-foreground'}`}>
                  {invitacion.estado === 'pendiente' ? 'Pendiente' : invitacion.estado === 'aceptada' ? 'Aceptada' : 'Vencida'}
                </span></div>
                <Link href={`/estudiante/invitaciones/${invitacion.invitacion_id}`} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-3 py-2 text-sm font-medium text-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring">Ver invitación</Link>
              </li>
            ))}
          </ul>
          {invitaciones.length === 0 && (
            <div className="p-8 text-center">
              <Mail size={34} className="mx-auto text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 font-medium text-foreground">Todavía no tienes invitaciones</p>
              <p className="mt-1 text-sm text-muted-foreground">Aparecerán cuando un docente te invite a un paralelo.</p>
            </div>
          )}

          {invitaciones.length > 0 && (
            <div className="border-t border-border px-5 py-3 text-xs text-muted-foreground">
              Mostrando las invitaciones más recientes.
              Fechas registradas desde el envío.
              <RefreshCw size={12} className="ml-2 inline" />
              {" "}Última consulta: {fechaCorta(new Date().toISOString())}
            </div>
          )}
        </section>
      )}
    </main>
  );
}


