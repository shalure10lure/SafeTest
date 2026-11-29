"use client";

import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Clock3,
  GraduationCap,
  Mail,
  RefreshCw,
  TrendingUp,
} from "lucide-react";

import Alerta from "@/components/ui/Alerta";
import { Badge, Card, CardHeader, StatCard } from "@/components/ui/Card";
import { ROUTES } from "@/constants/routes";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  ETIQUETAS_ESTADO,
  calcularEstado,
  type EstadoVisualEvaluacion,
} from "@/features/evaluaciones/estado-evaluacion-estudiante";
import { useEvaluacionesAsignadas } from "@/features/evaluaciones/hooks/useEvaluacionesAsignadas";
import {
  claseColorNota,
  formatoNumero,
  porcentajeResultado,
  promedioPublicados,
} from "@/features/resultados-estudiante/resumen";

// Hora (HH:mm) en la zona horaria de Bolivia.
const FORMATO_HORA = new Intl.DateTimeFormat("es-BO", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/La_Paz",
});

// Fecha corta con hora (para "Disponible desde").
const FORMATO_FECHA_HORA = new Intl.DateTimeFormat("es-BO", {
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/La_Paz",
});

// Estados que se muestran en "Mis evaluaciones" del inicio, en este orden.
const ORDEN_PRIORIDAD: EstadoVisualEvaluacion[] = [
  "en_curso",
  "disponible",
  "proxima",
];

export default function EstudiantePage() {
  const { usuario, isInitializing } = useAuth();

  // Misma fuente de datos que la pantalla "Mis evaluaciones".
  const {
    evaluaciones,
    rendiciones = {},
    resultados = {},
    cargando,
    cargandoEstados = false,
    error,
    recargar,
  } = useEvaluacionesAsignadas();

  // Estado calculado de cada evaluación.
  const filas = evaluaciones.map((evaluacion) => ({
    evaluacion,
    calculado: calcularEstado(
      evaluacion,
      rendiciones[evaluacion.examen_id],
      resultados[evaluacion.examen_id],
    ),
  }));

  // Evaluaciones "accionables": en curso, disponibles o próximas.
  const pendientes = filas
    .filter(({ calculado }) => ORDEN_PRIORIDAD.includes(calculado.estado))
    .sort(
      (a, b) =>
        ORDEN_PRIORIDAD.indexOf(a.calculado.estado) -
        ORDEN_PRIORIDAD.indexOf(b.calculado.estado),
    );

  // Conteos de las tarjetas superiores.
  const disponibles = filas.filter(({ calculado }) =>
    ["disponible", "en_curso"].includes(calculado.estado),
  ).length;
  const completadas = filas.filter(
    ({ calculado }) => calculado.estado === "entregada",
  ).length;

  // Resultados publicados (más recientes primero, como los entrega el backend).
  const listaResultados = Object.values(resultados);
  const publicados = listaResultados.filter(
    (resultado) => resultado.estado === "publicado",
  );
  const promedio = promedioPublicados(listaResultados);

  // Evaluación que se destaca en el banner verde.
  const destacada = pendientes.find(({ calculado }) =>
    ["en_curso", "disponible"].includes(calculado.estado),
  );

  // Mientras llegan los datos se muestra un guion en lugar de un 0 engañoso.
  const cargandoDatos = cargando || cargandoEstados;
  const valor = (numero: number) => (cargandoDatos ? "—" : numero);

  return (
    <main className="@container mx-auto w-full min-w-0 max-w-[1600px] min-h-full space-y-5 p-3 sm:p-6">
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

      {/* RESUMEN: evaluaciones disponibles, completadas y resultados publicados */}
      <section
        aria-label="Resumen académico"
        className="grid gap-3 @min-[440px]:grid-cols-2 @min-[800px]:grid-cols-3"
      >
        <StatCard
          etiqueta="Evaluaciones disponibles"
          valor={valor(disponibles)}
          icono={ClipboardList}
          tono="blue"
        />
        <StatCard
          etiqueta="Evaluaciones completadas"
          valor={valor(completadas)}
          icono={CheckCircle2}
          tono="emerald"
        />
        <StatCard
          etiqueta="Resultados publicados"
          valor={valor(publicados.length)}
          icono={TrendingUp}
          tono="violet"
        />
      </section>

      {/* Si no se pudo cargar la información, se avisa con opción de reintentar. */}
      {error && (
        <Alerta
          tono="error"
          titulo="No se pudo cargar tu resumen"
          accion={
            <button
              type="button"
              onClick={() => void recargar()}
              className="inline-flex items-center gap-2 text-sm font-semibold text-red-900 dark:text-red-100 underline underline-offset-2"
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              Intentar de nuevo
            </button>
          }
        >
          {error}
        </Alerta>
      )}

      {/* BANNER: evaluación disponible ahora (o en curso) */}
      {!cargandoDatos && destacada && (
        <section
          aria-label="Evaluación disponible ahora"
          className="flex flex-col gap-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 p-4 @min-[600px]:flex-row @min-[600px]:items-center @min-[600px]:justify-between"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
            >
              <CheckCircle2 className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
                {destacada.calculado.estado === "en_curso"
                  ? "Tienes una evaluación en curso"
                  : "Evaluación disponible ahora"}
              </p>
              <p className="mt-0.5 break-words text-xs text-emerald-800 dark:text-emerald-100">
                {destacada.evaluacion.titulo ?? "Evaluación sin título"}
                {destacada.evaluacion.disponible_hasta && (
                  <>
                    {" · Finaliza a las "}
                    {FORMATO_HORA.format(
                      new Date(destacada.evaluacion.disponible_hasta),
                    )}
                  </>
                )}
              </p>
            </div>
          </div>

          <Link
            href={ROUTES.estudiante.instruccionesEvaluacion(
              destacada.evaluacion.examen_id,
            )}
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {destacada.calculado.estado === "en_curso"
              ? "Continuar evaluación"
              : "Iniciar evaluación"}
          </Link>
        </section>
      )}

      {/* MIS EVALUACIONES + MIS RESULTADOS */}
      <section className="grid gap-4 @min-[800px]:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className="p-4 sm:p-5">
          <CardHeader
            titulo="Mis evaluaciones"
            descripcion="Evaluaciones disponibles para ti"
            accion={
              <Link
                href={ROUTES.estudiante.evaluaciones}
                className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-muted"
              >
                Ver todas
              </Link>
            }
          />

          <div className="mt-4 space-y-3">
            {cargandoDatos ? (
              <p role="status" className="text-sm text-muted-foreground">
                Cargando tus evaluaciones...
              </p>
            ) : pendientes.length === 0 ? (
              <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
                No tienes evaluaciones pendientes por ahora.
              </p>
            ) : (
              pendientes.slice(0, 3).map(({ evaluacion, calculado }) => {
                const etiqueta = ETIQUETAS_ESTADO[calculado.estado];
                const puedeRendir =
                  calculado.estado === "disponible" ||
                  calculado.estado === "en_curso";

                return (
                  <article
                    key={evaluacion.examen_id}
                    className="flex flex-col gap-3 rounded-lg border border-border p-3 @min-[560px]:flex-row @min-[560px]:items-center @min-[560px]:justify-between"
                  >
                    <div className="min-w-0">
                      <Badge tono={etiqueta.tono}>{etiqueta.etiqueta}</Badge>
                      <h3 className="mt-1.5 break-words text-sm font-semibold text-foreground">
                        {evaluacion.titulo ?? "Evaluación sin título"}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Docente: {evaluacion.docente ?? "No disponible"}
                      </p>
                      <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock3 className="size-3.5" aria-hidden="true" />
                        {evaluacion.duracion_min === null
                          ? "Duración no indicada"
                          : `${evaluacion.duracion_min} minutos`}
                        <span aria-hidden="true"> · </span>
                        {evaluacion.total_preguntas}{" "}
                        {evaluacion.total_preguntas === 1
                          ? "pregunta"
                          : "preguntas"}
                      </p>
                    </div>

                    {puedeRendir ? (
                      <Link
                        href={ROUTES.estudiante.instruccionesEvaluacion(
                          evaluacion.examen_id,
                        )}
                        className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-emerald-700 px-4 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        {calculado.estado === "en_curso"
                          ? "Continuar evaluación"
                          : "Iniciar evaluación"}
                      </Link>
                    ) : (
                      <p className="text-xs text-muted-foreground @min-[560px]:text-right">
                        Disponible desde:
                        <br />
                        <span className="font-semibold text-foreground">
                          {evaluacion.disponible_desde
                            ? FORMATO_FECHA_HORA.format(
                                new Date(evaluacion.disponible_desde),
                              )
                            : "Por confirmar"}
                        </span>
                      </p>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-4 sm:p-5">
            <CardHeader
              titulo="Mis resultados"
              descripcion="Evaluaciones calificadas"
            />

            <ul className="mt-4 space-y-2">
              {cargandoDatos ? (
                <li className="text-sm text-muted-foreground">
                  Cargando resultados...
                </li>
              ) : publicados.length === 0 ? (
                <li className="text-sm text-muted-foreground">
                  Aún no tienes resultados publicados.
                </li>
              ) : (
                publicados.slice(0, 3).map((resultado) => (
                  <li
                    key={resultado.examen_id}
                    className="flex items-center justify-between gap-3 text-sm"
                  >
                    <Link
                      href={ROUTES.estudiante.resultadoDetalle(
                        resultado.examen_id,
                      )}
                      className="min-w-0 truncate text-muted-foreground hover:text-foreground hover:underline"
                    >
                      {resultado.titulo ?? "Evaluación"}
                    </Link>
                    <span
                      className={`shrink-0 font-semibold ${claseColorNota(
                        porcentajeResultado(resultado),
                      )}`}
                    >
                      {formatoNumero(resultado.nota_final)}/
                      {formatoNumero(resultado.puntaje_total)}
                    </span>
                  </li>
                ))
              )}
            </ul>

            <Link
              href={ROUTES.estudiante.resultados}
              className="mt-4 inline-flex items-center gap-1 border-t border-border pt-3 text-xs font-medium text-primary hover:underline"
            >
              Ver todos los resultados
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </Card>

          {/* Mini resumen: completadas, pendientes y promedio. */}
          <Card className="grid grid-cols-3 gap-2 p-3">
            <div className="rounded-lg bg-muted p-3">
              <p className="text-[11px] text-muted-foreground">Completadas</p>
              <p className="mt-1 text-xl font-semibold text-emerald-600 dark:text-emerald-400">
                {valor(completadas)}
              </p>
            </div>
            <div className="rounded-lg bg-muted p-3">
              <p className="text-[11px] text-muted-foreground">Pendientes</p>
              <p className="mt-1 text-xl font-semibold text-amber-600 dark:text-amber-400">
                {valor(pendientes.length)}
              </p>
            </div>
            <div className="rounded-lg bg-muted p-3">
              <p className="text-[11px] text-muted-foreground">Promedio</p>
              <p className="mt-1 text-xl font-semibold text-blue-600 dark:text-blue-400">
                {cargandoDatos || promedio === null ? "—" : promedio}
              </p>
            </div>
          </Card>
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

          <Link
            href={ROUTES.estudiante.paralelos}
            className="mt-4 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline"
          >
            Ver mis paralelos
            <ArrowRight size={14} />
          </Link>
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
      <section className="rounded-xl border border-blue-100 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 p-5">
        <div className="flex items-start gap-3">
          <Mail
            size={21}
            className="shrink-0 text-blue-600 dark:text-blue-400"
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
              className="mt-3 inline-flex items-center gap-2 text-sm font-medium text-blue-700 dark:text-blue-300"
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
