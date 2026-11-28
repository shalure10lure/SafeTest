
"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ClipboardList,
  GraduationCap,
  Mail,
} from "lucide-react";

import { ROUTES } from "@/constants/routes";
import { useAuth } from "@/features/auth/hooks/useAuth";

export default function EstudiantePage() {
  const { usuario, isInitializing } = useAuth();

  return (
    <main className="@container mx-auto w-full min-w-0 max-w-7xl min-h-full space-y-5 p-3 sm:p-6">
      {/* BIENVENIDA */}
      <section>
        <h1 className="text-2xl font-semibold text-foreground">
          {isInitializing
            ? "Bienvenido a SafeTest"
            : `¡Hola, ${usuario?.nombre ?? "estudiante"}!`}
        </h1>

        <p className="mt-2 text-sm text-muted-foreground">
          Consulta tus invitaciones, paralelos y
          evaluaciones académicas.
        </p>
      </section>

      {/* TARJETA DE BIENVENIDA */}
      <section className="rounded-2xl bg-linear-to-br from-brand-dark via-brand to-blue-700 p-4 text-white sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="max-w-xl">
            <div className="mb-4 inline-flex rounded-xl bg-white/10 p-3">
              <GraduationCap size={28} />
            </div>

            <h2 className="text-xl font-bold">
              Tu espacio académico
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-blue-100">
              Desde aquí podrás gestionar las
              invitaciones que recibas y acceder
              a los paralelos en los que estés inscrito.
            </p>
          </div>

          <BookOpen
            size={72}
            className="hidden text-blue-200/40 sm:block"
          />
        </div>
      </section>

      {/* SECCIONES */}
      <section className="grid gap-3 @min-[440px]:grid-cols-2 @min-[800px]:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-4 inline-flex rounded-lg bg-secondary p-3 text-primary">
            <Mail size={23} />
          </div>

          <h3 className="font-semibold text-foreground">
            Mis invitaciones
          </h3>

          <p className="mt-2 text-sm text-muted-foreground">
            Consulta las invitaciones que te enviaron
            tus docentes.
          </p>

          <Link href="/estudiante/invitaciones" className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline">Ver mis invitaciones <ArrowRight size={14} /></Link>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-4 inline-flex rounded-lg bg-secondary p-3 text-primary">
            <BookOpen size={23} />
          </div>

          <h3 className="font-semibold text-foreground">
            Mis paralelos
          </h3>

          <p className="mt-2 text-sm text-muted-foreground">
            Revisa los grupos a los que perteneces
            después de aceptar una invitación.
          </p>

          <p className="mt-4 text-xs font-medium text-muted-foreground">
            Próxima sección: paralelos inscritos
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5">
          <div className="mb-4 inline-flex rounded-lg bg-secondary p-3 text-primary">
            <ClipboardList size={23} />
          </div>

          <h3 className="font-semibold text-foreground">
            Mis evaluaciones
          </h3>

          <p className="mt-2 text-sm text-muted-foreground">
            Accede a las evaluaciones asignadas
            por tus docentes.
          </p>

          <Link
            href={ROUTES.estudiante.evaluaciones}
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Ver mis evaluaciones
            <ArrowRight size={14} />
          </Link>
        </div>
      </section>

      {/* ACCESO A LA INVITACIÓN POR CORREO */}
      <section className="rounded-xl border border-blue-100 bg-blue-50 p-5">
        <div className="flex items-start gap-3">
          <Mail
            size={21}
            className="shrink-0 text-blue-600"
          />

          <div>
            <h3 className="font-semibold text-foreground">
              ¿Recibiste una invitación por correo?
            </h3>

            <p className="mt-1 text-sm text-muted-foreground">
              Abre el enlace de tu correo para consultar
              y aceptar la invitación. También puedes consultar tus invitaciones desde el panel de estudiante.
            </p>

            <Link
              href="/estudiante/invitaciones"
              className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-blue-700"
            >
              Ir a mis invitaciones
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
