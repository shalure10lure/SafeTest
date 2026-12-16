'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, LockKeyhole, MessageSquareText } from 'lucide-react';
import { ROUTES } from '@/constants/routes';
import type { DetalleResultadoEstudiante } from '@/features/resultados-estudiante/resultados.types';
import ResultadoCodigo from '@/features/resultados-estudiante/components/ResultadoCodigo';
import { mensajeErrorResultado, resultadosEstudianteService } from '@/features/resultados-estudiante/resultados.service';

const formato = (valor: string | number) => Number(valor).toLocaleString('es-BO', { maximumFractionDigits: 2 });

export default function DetalleResultadoPage() {
  const { id } = useParams<{ id: string }>();
  const examenId = Number(id);
  const idValido = Number.isSafeInteger(examenId) && examenId > 0;
  const [resultado, setDetalle] = useState<DetalleResultadoEstudiante | null>(null);
  const detalle = idValido && resultado?.examen_id === examenId ? resultado : null;
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    if (idValido) {
      resultadosEstudianteService.detalle(examenId)
        .then((r) => { if (activo) setDetalle(r); })
        .catch((e: unknown) => { if (activo) setError(mensajeErrorResultado(e)); })
        .finally(() => { if (activo) setCargando(false); });
    }
    return () => { activo = false; };
  }, [examenId, idValido]);

  const errorMostrado = idValido ? error : 'El identificador de la evaluación es inválido.';
  const cargandoMostrado = idValido ? cargando : false;

  const porcentaje = useMemo(() => {
    const valor = Number(detalle?.nota_final ?? NaN);
    const max = Number(detalle?.puntaje_total ?? NaN);
    return Number.isFinite(valor) && Number.isFinite(max) && max > 0
      ? Math.min(100, Math.max(0, Math.round((valor / max) * 100))) : null;
  }, [detalle]);
  const comentarios = detalle?.preguntas.flatMap((pregunta) =>
    pregunta.incisos.filter((i) => i.retroalimentacion?.trim()).map((i) => ({
      clave: `${pregunta.pregunta_id}-${i.letra}`,
      titulo: `P${pregunta.orden}${pregunta.incisos.length > 1 ? i.letra : ''}`,
      comentario: i.retroalimentacion!,
    })),
  ) ?? [];

  return (
    <main className="@container mx-auto w-full min-w-0 max-w-6xl space-y-5 p-3 text-foreground sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="mt-1 text-2xl font-bold">Detalle del resultado</h1>
          {detalle?.titulo && <p className="mt-1 text-sm text-muted-foreground">{detalle.titulo}{detalle.materia ? ` — ${detalle.materia}` : ''}</p>}
        </div>
        <Link href="/estudiante/resultados" className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-muted">← Volver a resultados</Link>
        {detalle && (
          <Link href={ROUTES.estudiante.retroalimentacionDetalle(examenId)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400">
            Ver retroalimentación personalizada
          </Link>
        )}
      </div>
      {errorMostrado && <div role="alert" className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-700 dark:text-red-300">{errorMostrado}</div>}
      {cargandoMostrado ? <p role="status" className="text-sm text-muted-foreground">Cargando resultado oficial…</p> : detalle && (
        <>
          {/* Encabezado: círculo con el porcentaje + datos (sin superposición). */}
          <section className="grid gap-5 rounded-xl border border-border bg-card p-5 @min-[640px]:grid-cols-[7rem_minmax(0,1fr)] @min-[640px]:items-center sm:p-6">
            <div className="flex size-28 shrink-0 flex-col items-center justify-center rounded-full border-[9px] border-emerald-500 bg-card">
              <span className="text-2xl font-bold">{porcentaje === null ? '—' : porcentaje}</span>
              <span className="text-xs text-muted-foreground">{porcentaje === null ? '' : '%'}</span>
            </div>
            <div className="min-w-0 space-y-4">
              <dl className="grid gap-4 @min-[760px]:grid-cols-3">
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Evaluación</dt>
                  <dd className="mt-1 break-words font-semibold">{detalle.titulo ?? `#${detalle.examen_id}`}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Materia</dt>
                  <dd className="mt-1 break-words font-semibold">{detalle.materia ?? '—'}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Calificación oficial</dt>
                  <dd className="mt-1 font-bold text-emerald-600 dark:text-emerald-400">{formato(detalle.nota_final)}/{detalle.puntaje_total === null ? '—' : formato(detalle.puntaje_total)}</dd>
                </div>
              </dl>
              <p className="break-words text-xs text-muted-foreground">{detalle.docente ? `Docente: ${detalle.docente} · ` : ''}Publicado el {new Date(detalle.fecha_publicacion).toLocaleString('es-BO')}</p>
            </div>
          </section>
          {/* Puntaje por pregunta: siempre visible (no revela soluciones). */}
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-bold">Puntaje por pregunta</h2>
            <ul className="mt-3 divide-y divide-border">
              {detalle.preguntas.map((pregunta) => (
                <li key={pregunta.pregunta_id} className="flex items-start justify-between gap-4 py-2.5 text-sm">
                  <span className="min-w-0 break-words text-muted-foreground"><strong className="text-foreground">P{pregunta.orden}.</strong> <span className="line-clamp-2">{pregunta.enunciado}</span></span>
                  <span className="shrink-0 font-semibold">{formato(pregunta.puntaje_obtenido)}<span className="font-normal text-muted-foreground">/{formato(pregunta.puntaje_max)}</span></span>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-xl border border-border bg-card p-5">
            <div className="mb-4 flex items-center gap-2"><MessageSquareText className="text-blue-600 dark:text-blue-400" size={18}/><h2 className="font-bold">Retroalimentación del docente</h2></div>
            {comentarios.length ? (
              <div className="space-y-2">
                {comentarios.map((c) => (
                  <article key={c.clave} className="flex gap-3 rounded-lg border border-border bg-muted px-4 py-3 text-sm">
                    <span className="shrink-0 font-bold text-blue-700 dark:text-blue-300">{c.titulo}</span>
                    <p className="text-foreground">{c.comentario}</p>
                  </article>
                ))}
              </div>
            ) : <p className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">El docente no dejó comentarios en esta evaluación.</p>}
          </section>
          {/* El código propio se muestra con la nota publicada, aun sin soluciones autorizadas. */}
          {detalle.preguntas.some((pregunta) => pregunta.incisos.some((inciso) => inciso.tipo_respuesta === 'codigo')) && (
            <section className="space-y-4 rounded-xl border border-border bg-card p-5">
              <h2 className="font-bold">Resultados de programación</h2>
              {detalle.preguntas.map((pregunta) => {
                const incisosCodigo = pregunta.incisos.filter((inciso) => inciso.tipo_respuesta === 'codigo');
                if (!incisosCodigo.length) return null;
                return (
                  <article key={pregunta.pregunta_id} className="min-w-0 space-y-3">
                    <h3 className="break-words text-sm font-semibold">Pregunta {pregunta.orden}: {pregunta.enunciado}</h3>
                    <p className="text-sm text-muted-foreground">Puntaje oficial de la pregunta: {formato(pregunta.puntaje_obtenido)} / {formato(pregunta.puntaje_max)}</p>
                    {incisosCodigo.map((inciso) => (
                      <div key={inciso.letra} className="min-w-0 space-y-2">
                        {pregunta.incisos.length > 1 && <p className="text-xs font-medium">Inciso {inciso.letra}: {inciso.enunciado_inciso}</p>}
                        <ResultadoCodigo entrega={inciso.entrega_codigo ?? null} />
                      </div>
                    ))}
                  </article>
                );
              })}
            </section>
          )}
          <section className="flex items-center gap-3 rounded-xl border border-border bg-muted p-5">
            {detalle.respuestas_correctas_disponibles ? <CheckCircle2 size={22} className="text-emerald-600 dark:text-emerald-400"/> : <LockKeyhole size={22} className="text-muted-foreground"/>}
            <div>
              <h2 className="font-semibold">Soluciones de referencia {detalle.respuestas_correctas_disponibles ? 'autorizadas' : '— contenido restringido'}</h2>
              <p className="text-xs text-muted-foreground">{detalle.respuestas_correctas_disponibles
                ? 'El docente autorizó las respuestas correctas. Puedes consultarlas aquí debajo.'
                : 'Las respuestas correctas y soluciones solo serán visibles cuando tu docente las autorice.'}</p>
            </div>
          </section>
          {detalle.respuestas_correctas_disponibles && (
            <section className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-card p-5">
              <h2 className="text-lg font-bold text-emerald-800 dark:text-emerald-100">Respuestas correctas y soluciones</h2>
              <p className="mt-1 text-xs text-muted-foreground">Soluciones autorizadas por el docente para esta evaluación.</p>
              <div className="mt-4 space-y-4">
                {detalle.preguntas.map((pregunta) => (
                  <article key={pregunta.pregunta_id} className="rounded-lg border border-border p-4">
                    <h3 className="font-semibold">Pregunta {pregunta.orden}: {pregunta.enunciado}</h3>
                    {pregunta.explicacion && (
                      <p className="mt-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 p-3 text-sm text-blue-900 dark:text-blue-100">
                        <strong>Explicación:</strong> {pregunta.explicacion}
                      </p>
                    )}
                    <div className="mt-3 space-y-3">
                      {pregunta.incisos.map((inciso) => {
                        if (inciso.tipo_respuesta === 'codigo') {
                          return (
                            <p key={inciso.letra} className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                              Inciso {inciso.letra}: consulta tu código y los veredictos públicos disponibles en Resultados de programación.
                            </p>
                          );
                        }
                        const solucion = inciso.respuesta_correcta;
                        const tieneSolucion = !!solucion && (
                          solucion.opciones_correctas.length > 0 ||
                          solucion.valor_correcto !== null ||
                          !!solucion.solucion_referencia
                        );
                        return (
                          <div key={inciso.letra} className="rounded-lg bg-muted p-3 text-sm">
                            <p className="font-semibold">Inciso {inciso.letra}: {inciso.enunciado_inciso}</p>
                            {inciso.respuesta_estudiante && (
                              <p className="mt-2 whitespace-pre-wrap text-muted-foreground">
                                <strong>Tu respuesta:</strong> {inciso.respuesta_estudiante}
                              </p>
                            )}
                            {solucion?.opciones_correctas.length ? (
                              <p className="mt-2 text-emerald-800 dark:text-emerald-100">
                                <strong>{solucion.opciones_correctas.length > 1 ? 'Opciones correctas' : 'Opción correcta'}:</strong>{' '}
                                {solucion.opciones_correctas.map((op) => `${op.nro_opcion}. ${op.texto_opcion}`).join(' · ')}
                              </p>
                            ) : null}
                            {solucion?.valor_correcto !== null && solucion?.valor_correcto !== undefined && (
                              <p className="mt-2 text-emerald-800 dark:text-emerald-100">
                                <strong>Valor correcto:</strong> {solucion.valor_correcto}
                                {solucion.tolerancia !== null ? ` (tolerancia: ${solucion.tolerancia})` : ''}
                              </p>
                            )}
                            {solucion?.solucion_referencia && (
                              <p className="mt-2 whitespace-pre-wrap text-emerald-800 dark:text-emerald-100">
                                <strong>Solución de referencia / rúbrica:</strong> {solucion.solucion_referencia}
                              </p>
                            )}
                            {!tieneSolucion && (
                              <p className="mt-2 text-muted-foreground">No hay una solución de referencia registrada para este inciso.</p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}
          <section className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-bold">Puntaje por pregunta</h2>
            <p className="mt-1 text-xs text-muted-foreground">Tus puntos oficiales y los comentarios disponibles.</p>
            <div className="mt-5 divide-y divide-border">
              {detalle.preguntas.map((pregunta) => {
                const maximo = Number(pregunta.puntaje_max);
                const obtenido = Number(pregunta.puntaje_obtenido);
                const progreso = maximo > 0 ? Math.max(0, Math.min(100, obtenido / maximo * 100)) : 0;
                return (
                  <div key={pregunta.pregunta_id} className="space-y-2 py-4 first:pt-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="w-12 text-xs font-bold text-blue-700 dark:text-blue-300">P{pregunta.orden}</span>
                      <span className="min-w-0 flex-1 break-words text-sm font-medium">{pregunta.enunciado}</span>
                      <span className="text-sm font-bold">{formato(obtenido)} <span className="font-normal text-muted-foreground">/ {formato(maximo)}</span></span>
                    </div>
                    <div className="ml-0 h-2 overflow-hidden rounded-full bg-muted sm:ml-12"><div className={`h-full rounded-full ${progreso >= 60 ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${progreso}%` }}/></div>
                    {pregunta.incisos.length > 1 && (
                      <div className="mt-2 space-y-1 pl-0 sm:pl-12 text-xs text-muted-foreground">
                        {pregunta.incisos.map((i) => <div key={i.letra}>Inciso {i.letra}: {formato(i.puntaje_obtenido)} / {formato(i.puntaje_max)} puntos (escala del banco)</div>)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}
    </main>
  );
}


