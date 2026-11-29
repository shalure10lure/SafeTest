'use client';

import Link from 'next/link';
import { Lock, RefreshCw, TrendingUp } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import {
    claseColorNota,
    formatoNumero,
    porcentajeResultado,
    promedioPublicados,
} from '@/features/resultados-estudiante/resumen';
import { useResultadosEstudiante } from '@/features/resultados-estudiante/useResultadosEstudiante';

// Fecha corta en zona horaria de Bolivia.
const FORMATO_FECHA = new Intl.DateTimeFormat('es-BO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'America/La_Paz',
});

/** Lista de resultados del estudiante: solo muestra notas ya publicadas. */
export default function ResultadosEstudiantePage() {
    const { resultados, cargando, error, recargar } = useResultadosEstudiante();

    // Separa lo publicado de lo que el docente todavía está revisando.
    const publicados = resultados.filter((r) => r.estado === 'publicado');
    const enCorreccion = resultados.filter((r) => r.estado !== 'publicado');
    const promedio = promedioPublicados(resultados);

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-7xl min-h-full space-y-5 p-3 sm:p-6">
            {cargando ? (
                <p role="status" className="text-sm text-muted-foreground">
                    Cargando tus resultados...
                </p>
            ) : error ? (
                <Alerta
                    tono="error"
                    titulo="No se pudieron cargar tus resultados"
                    accion={
                        <button
                            type="button"
                            onClick={() => void recargar()}
                            className="inline-flex items-center gap-2 text-sm font-semibold text-red-900 underline underline-offset-2"
                        >
                            <RefreshCw className="size-4" aria-hidden="true" />
                            Intentar de nuevo
                        </button>
                    }
                >
                    {error}
                </Alerta>
            ) : resultados.length === 0 ? (
                <section className="rounded-xl border border-dashed border-input bg-card px-6 py-12 text-center">
                    <TrendingUp
                        className="mx-auto size-9 text-muted-foreground"
                        aria-hidden="true"
                    />
                    <h2 className="mt-3 text-sm font-semibold text-foreground">
                        Todavía no tienes resultados
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Cuando entregues una evaluación y tu docente publique la
                        nota, aparecerá aquí.
                    </p>
                </section>
            ) : (
                <>
                    {/* Resumen superior. */}
                    <section
                        aria-label="Resumen de resultados"
                        className="grid gap-3 @min-[440px]:grid-cols-2 @min-[800px]:grid-cols-3"
                    >
                        <Card className="p-5">
                            <p className="text-xs font-medium text-muted-foreground">
                                Resultados publicados
                            </p>
                            <p className="mt-1 text-3xl font-semibold text-emerald-600">
                                {publicados.length}
                            </p>
                        </Card>
                        <Card className="p-5">
                            <p className="text-xs font-medium text-muted-foreground">
                                Promedio general
                            </p>
                            <p className="mt-1 text-3xl font-semibold text-blue-600">
                                {promedio === null ? '—' : `${promedio}/100`}
                            </p>
                        </Card>
                        <Card className="p-5">
                            <p className="text-xs font-medium text-muted-foreground">
                                En corrección (no publicados)
                            </p>
                            <p className="mt-1 text-3xl font-semibold text-amber-600">
                                {enCorreccion.length}
                            </p>
                        </Card>
                    </section>

                    {/* Aviso: resultados que aún no se publican. */}
                    {enCorreccion.length > 0 && (
                        <Alerta
                            tono="aviso"
                            titulo={
                                enCorreccion.length === 1
                                    ? `Resultado no publicado · ${enCorreccion[0].titulo ?? 'Evaluación'}`
                                    : `${enCorreccion.length} resultados no publicados`
                            }
                        >
                            {enCorreccion.length === 1
                                ? 'Tu docente aún está revisando esta evaluación. La calificación y la retroalimentación aparecerán aquí cuando se publiquen.'
                                : `Tu docente aún está revisando: ${enCorreccion
                                      .map((r) => r.titulo ?? 'Evaluación')
                                      .join(', ')}. Las calificaciones aparecerán aquí cuando se publiquen.`}
                        </Alerta>
                    )}

                    {/* Tabla de resultados. */}
                    <Card className="overflow-x-auto">
                        <table className="w-full min-w-[640px] text-left text-sm">
                            <thead>
                                <tr className="border-b border-border bg-muted text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                                    <th className="px-4 py-3">Evaluación</th>
                                    <th className="px-4 py-3">Materia</th>
                                    <th className="px-4 py-3">Fecha</th>
                                    <th className="px-4 py-3">Calificación</th>
                                    <th className="px-4 py-3">Estado</th>
                                    <th className="px-4 py-3">Acción</th>
                                </tr>
                            </thead>
                            <tbody>
                                {resultados.map((resultado) => {
                                    const publicado =
                                        resultado.estado === 'publicado';

                                    return (
                                        <tr
                                            key={resultado.examen_id}
                                            className="border-b border-border last:border-0"
                                        >
                                            <td className="px-4 py-3 font-medium text-foreground">
                                                {resultado.titulo ?? 'Evaluación'}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {resultado.materia ?? '—'}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {resultado.fecha_envio
                                                    ? FORMATO_FECHA.format(
                                                          new Date(resultado.fecha_envio),
                                                      )
                                                    : '—'}
                                            </td>
                                            <td
                                                className={`px-4 py-3 font-semibold ${claseColorNota(
                                                    porcentajeResultado(resultado),
                                                )}`}
                                            >
                                                {publicado
                                                    ? `${formatoNumero(resultado.nota_final)}/${formatoNumero(resultado.puntaje_total)}`
                                                    : '—'}
                                            </td>
                                            <td className="px-4 py-3">
                                                {publicado ? (
                                                    <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700">
                                                        Publicada
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                                                        <Lock className="size-3" aria-hidden="true" />
                                                        En corrección
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                {publicado ? (
                                                    <Link
                                                        href={ROUTES.estudiante.resultadoDetalle(
                                                            resultado.examen_id,
                                                        )}
                                                        className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-muted"
                                                    >
                                                        Ver detalle
                                                    </Link>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">
                                                        Pendiente
                                                    </span>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </Card>
                </>
            )}
        </main>
    );
}
