'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { FORM_INPUT, FORM_SECONDARY } from '@/components/ui/form-styles';
import { cn } from '@/lib/utils';

import type {
  EvaluacionDocenteBasica,
  ResumenCalificaciones,
} from '../calificaciones.types';
import {
  calificacionesService,
  mensajeErrorCalificaciones,
} from '../services/calificaciones.service';

// ─────────────────────────────────────────────────────────────────────────────
// Resultados (docente) — «Revisión general de resultados»
// Vista general de TODAS las evaluaciones publicadas: en qué punto está la
// revisión de cada una y acceso directo a su pantalla de revisión
// (/docente/evaluaciones/[id]/calificaciones), que ya existe.
// Responsivo: tabla en pantallas medianas y grandes, tarjetas en celular.
// ─────────────────────────────────────────────────────────────────────────────

// Estados posibles de una evaluación dentro de la revisión
type EstadoResultado = 'sin_entregas' | 'en_revision' | 'listo' | 'publicado';
type Filtro = 'todas' | EstadoResultado;

// Una fila de la tabla: la evaluación y su resumen (null si falló la consulta)
interface FilaResultado {
  evaluacion: EvaluacionDocenteBasica;
  resumen: ResumenCalificaciones | null;
}

// Texto y colores del badge de cada estado (mismos tonos que la revisión)
const ESTADOS: Record<EstadoResultado, { texto: string; clase: string }> = {
  sin_entregas: {
    texto: 'Sin entregas',
    clase: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  en_revision: {
    texto: 'Revisión pendiente',
    clase: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  },
  listo: {
    texto: 'Listo para publicar',
    clase: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-200',
  },
  publicado: {
    texto: 'Publicado',
    clase: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200',
  },
};

// Opciones del filtro por estado
const FILTROS: { valor: Filtro; texto: string }[] = [
  { valor: 'todas', texto: 'Todas' },
  { valor: 'en_revision', texto: 'Por revisar' },
  { valor: 'listo', texto: 'Listas' },
  { valor: 'publicado', texto: 'Publicadas' },
  { valor: 'sin_entregas', texto: 'Sin entregas' },
];

// Convierte un texto numérico en número (o null si no es válido)
const numero = (valor: string | null): number | null => {
  if (valor === null) return null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
};

// Puntos con hasta 2 decimales en formato boliviano
const puntos = (valor: number) =>
  valor.toLocaleString('es-BO', { maximumFractionDigits: 2 });

// Deduce el estado a partir del resumen del backend
function estadoDe(resumen: ResumenCalificaciones): EstadoResultado {
  if (resumen.resultados_publicados_en) return 'publicado';
  if (resumen.total_rendiciones === 0) return 'sin_entregas';
  if (resumen.calificaciones_revisadas_en) return 'listo';
  return 'en_revision';
}

// Promedio de las notas ya completas (null si todavía no hay ninguna)
function promedioDe(resumen: ResumenCalificaciones): number | null {
  const notas = resumen.estudiantes
    .filter((e) => e.lista_para_publicar)
    .map((e) => numero(e.nota_final))
    .filter((n): n is number => n !== null);
  return notas.length > 0 ? notas.reduce((a, b) => a + b, 0) / notas.length : null;
}

// Tarjeta de resumen superior
function Indicador({
  titulo,
  valor,
  detalle,
  clase,
}: {
  titulo: string;
  valor: number;
  detalle: string;
  clase: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <p className="text-xs font-medium text-muted-foreground">{titulo}</p>
      <p className={cn('mt-2 text-2xl font-bold', clase)}>{valor}</p>
      <p className="mt-1 text-[11px] text-muted-foreground">{detalle}</p>
    </div>
  );
}

export default function ResultadosDocente() {
  const [filas, setFilas] = useState<FilaResultado[]>([]); // Evaluaciones con su resumen
  const [cargando, setCargando] = useState(true); // Estado de carga inicial
  const [error, setError] = useState<string | null>(null); // Error general
  const [busqueda, setBusqueda] = useState(''); // Texto del buscador
  const [filtro, setFiltro] = useState<Filtro>('todas'); // Filtro por estado

  // Carga la lista de evaluaciones publicadas y el resumen de cada una
  const cargar = useCallback(async (esVigente: () => boolean) => {
    setCargando(true);
    setError(null);
    try {
      const evaluaciones = (await calificacionesService.listarEvaluaciones()).filter(
        (e) => e.estado === 'publicado',
      );
      // allSettled: si falla el resumen de una, las demás se siguen mostrando
      const resumenes = await Promise.allSettled(
        evaluaciones.map((e) => calificacionesService.resumen(e.examen_id)),
      );
      if (!esVigente()) return;
      setFilas(
        evaluaciones.map((evaluacion, indice) => {
          const resultado = resumenes[indice];
          return {
            evaluacion,
            resumen: resultado.status === 'fulfilled' ? resultado.value : null,
          };
        }),
      );
    } catch (fallo: unknown) {
      if (esVigente()) setError(mensajeErrorCalificaciones(fallo));
    } finally {
      if (esVigente()) setCargando(false);
    }
  }, []);

  // Carga inicial; `vigente` evita actualizar el estado si se desmonta
  useEffect(() => {
    let vigente = true;
    void cargar(() => vigente);
    return () => {
      vigente = false;
    };
  }, [cargar]);

  // Contadores de las tarjetas superiores
  const conteo = useMemo(() => {
    const total = { en_revision: 0, listo: 0, publicado: 0, pendientes: 0 };
    for (const { resumen } of filas) {
      if (!resumen) continue;
      const estado = estadoDe(resumen);
      if (estado === 'en_revision') {
        total.en_revision += 1;
        total.pendientes += resumen.total_pendientes;
      }
      if (estado === 'listo') total.listo += 1;
      if (estado === 'publicado') total.publicado += 1;
    }
    return total;
  }, [filas]);

  // Filas visibles según búsqueda y filtro
  const visibles = useMemo(() => {
    const texto = busqueda.trim().toLowerCase();
    return filas.filter(({ evaluacion, resumen }) => {
      const nombre = `${evaluacion.titulo ?? ''} ${evaluacion.materia?.nombre ?? ''}`.toLowerCase();
      if (texto && !nombre.includes(texto)) return false;
      if (filtro === 'todas') return true;
      return resumen !== null && estadoDe(resumen) === filtro;
    });
  }, [filas, busqueda, filtro]);

  // Enlace a la revisión de una evaluación
  const hrefRevision = (id: number) => `/docente/evaluaciones/${id}/calificaciones`;

  return (
    <div className="space-y-5">
      {error && (
        <Alerta tono="error" titulo="No se pudieron cargar los resultados" onCerrar={() => setError(null)}>
          {error}
        </Alerta>
      )}

      {/* Tarjetas de resumen: 2 columnas en celular, 4 desde xl */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Indicador titulo="Evaluaciones publicadas" valor={filas.length} detalle="Con resultados por revisar o publicar" clase="text-foreground" />
        <Indicador titulo="Por revisar" valor={conteo.en_revision} detalle={`${conteo.pendientes} rendiciones pendientes`} clase="text-amber-600 dark:text-amber-300" />
        <Indicador titulo="Listas para publicar" valor={conteo.listo} detalle="Revisión confirmada" clase="text-blue-600 dark:text-blue-400" />
        <Indicador titulo="Resultados publicados" valor={conteo.publicado} detalle="Ya visibles para los estudiantes" clase="text-emerald-600 dark:text-emerald-400" />
      </div>

      <section aria-label="Evaluaciones y su estado de revisión" className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {/* Barra de búsqueda y filtros: se apila en celular */}
        <div className="flex flex-col gap-3 border-b border-border p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-foreground">Evaluaciones</h2>
            <p className="text-xs text-muted-foreground">Abre una evaluación para revisar notas y publicar resultados.</p>
          </div>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-center">
            <input
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar evaluación o materia…"
              aria-label="Buscar evaluación"
              className={cn(FORM_INPUT, 'sm:w-64')}
            />
            <button type="button" onClick={() => void cargar(() => true)} disabled={cargando} className={FORM_SECONDARY}>
              <RefreshCw className={cn('size-3.5', cargando && 'animate-spin')} aria-hidden="true" />
              Actualizar
            </button>
          </div>
        </div>

        {/* Filtros por estado: en celular se desplazan en horizontal */}
        <div role="group" aria-label="Filtrar por estado" className="flex gap-2 overflow-x-auto border-b border-border px-4 py-3">
          {FILTROS.map((opcion) => (
            <button
              key={opcion.valor}
              type="button"
              aria-pressed={filtro === opcion.valor}
              onClick={() => setFiltro(opcion.valor)}
              className={cn(
                'min-h-9 shrink-0 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                filtro === opcion.valor
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-foreground hover:bg-muted',
              )}
            >
              {opcion.texto}
            </button>
          ))}
        </div>

        {cargando ? (
          <div role="status" className="p-10 text-sm text-muted-foreground">Cargando los resultados de tus evaluaciones…</div>
        ) : visibles.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            {filas.length === 0 ? (
              <>
                Todavía no tienes evaluaciones publicadas.{' '}
                <Link href="/docente/evaluaciones" className="font-medium text-primary hover:underline">Ir a Mis evaluaciones</Link>
              </>
            ) : (
              'No hay evaluaciones que coincidan con los filtros.'
            )}
          </div>
        ) : (
          <>
            {/* TABLA (desde md) */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="bg-muted/50 text-[11px] uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Evaluación</th>
                    <th className="px-4 py-3 font-semibold">Entregas</th>
                    <th className="px-4 py-3 font-semibold">Pendientes</th>
                    <th className="px-4 py-3 font-semibold">Promedio</th>
                    <th className="px-4 py-3 font-semibold">Estado</th>
                    <th className="px-4 py-3 text-right font-semibold">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visibles.map(({ evaluacion, resumen }) => {
                    const estado = resumen ? ESTADOS[estadoDe(resumen)] : null;
                    const promedio = resumen ? promedioDe(resumen) : null;
                    const total = resumen ? numero(resumen.puntaje_total) : null;
                    return (
                      <tr key={evaluacion.examen_id} className="hover:bg-muted/40">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-foreground">{evaluacion.titulo ?? `Evaluación #${evaluacion.examen_id}`}</p>
                          <p className="text-xs text-muted-foreground">{evaluacion.materia?.nombre ?? 'Sin materia'}</p>
                        </td>
                        <td className="px-4 py-3">{resumen ? resumen.total_rendiciones : '—'}</td>
                        <td className="px-4 py-3">
                          {resumen && resumen.total_pendientes > 0 ? (
                            <span className="font-semibold text-amber-600 dark:text-amber-400">{resumen.total_pendientes}</span>
                          ) : resumen ? '0' : '—'}
                        </td>
                        <td className="px-4 py-3">
                          {promedio === null ? '—' : <><span className="font-semibold">{puntos(promedio)}</span><span className="text-xs text-muted-foreground">/{total === null ? '—' : puntos(total)}</span></>}
                        </td>
                        <td className="px-4 py-3">
                          {estado ? (
                            <span className={cn('inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide', estado.clase)}>{estado.texto}</span>
                          ) : (
                            <span className="text-xs text-muted-foreground">No disponible</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Link href={hrefRevision(evaluacion.examen_id)} className={cn(FORM_SECONDARY, 'min-h-9 whitespace-nowrap px-3 text-xs')}>
                            Revisar resultados <ArrowRight className="size-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* TARJETAS (celular) */}
            <ul className="divide-y divide-border md:hidden">
              {visibles.map(({ evaluacion, resumen }) => {
                const estado = resumen ? ESTADOS[estadoDe(resumen)] : null;
                const promedio = resumen ? promedioDe(resumen) : null;
                const total = resumen ? numero(resumen.puntaje_total) : null;
                return (
                  <li key={evaluacion.examen_id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-semibold text-foreground">{evaluacion.titulo ?? `Evaluación #${evaluacion.examen_id}`}</p>
                        <p className="text-xs text-muted-foreground">{evaluacion.materia?.nombre ?? 'Sin materia'}</p>
                      </div>
                      {estado && (
                        <span className={cn('shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide', estado.clase)}>{estado.texto}</span>
                      )}
                    </div>
                    <dl className="grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="rounded-lg bg-muted/50 p-2"><dt className="text-muted-foreground">Entregas</dt><dd className="mt-0.5 font-semibold text-foreground">{resumen ? resumen.total_rendiciones : '—'}</dd></div>
                      <div className="rounded-lg bg-muted/50 p-2"><dt className="text-muted-foreground">Pendientes</dt><dd className="mt-0.5 font-semibold text-foreground">{resumen ? resumen.total_pendientes : '—'}</dd></div>
                      <div className="rounded-lg bg-muted/50 p-2"><dt className="text-muted-foreground">Promedio</dt><dd className="mt-0.5 font-semibold text-foreground">{promedio === null ? '—' : `${puntos(promedio)}${total === null ? '' : `/${puntos(total)}`}`}</dd></div>
                    </dl>
                    <Link href={hrefRevision(evaluacion.examen_id)} className={cn(FORM_SECONDARY, 'w-full')}>
                      Revisar resultados <ArrowRight className="size-4" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="border-t border-border px-4 py-3 text-right text-xs text-muted-foreground">
              {visibles.length} de {filas.length} evaluaciones
            </div>
          </>
        )}
      </section>
    </div>
  );
}
