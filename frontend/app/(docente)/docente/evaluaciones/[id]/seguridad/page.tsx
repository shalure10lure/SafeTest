'use client';

import BotonVolver from '@/components/ui/BotonVolver';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/ToastProvider';
import AccesosEvaluacion from '@/features/evaluaciones/components/AccesosEvaluacion';
import { useMonitoreoEnVivo } from '@/features/evaluaciones/hooks/useMonitoreoEnVivo';
import { evaluacionesService } from '@/features/evaluaciones/services/evaluaciones.service';
import { mensajeDeError } from '@/features/evaluaciones/mensaje-error';
import type { ResumenSeguridadDocente, RendicionSeguridadDocente } from '@/features/evaluaciones/types';
import { ChevronDown, Radio, WifiOff } from 'lucide-react';
import { useParams } from 'next/navigation';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';

type Estado = 'en_curso' | 'bloqueado' | 'finalizado' | 'vencido' | 'sin_iniciar' | 'desconocido';

type Fila = {
  estudiante_id: number;
  nombre_completo: string;
  rendicion: RendicionSeguridadDocente | null;
};

const ESTADOS: Record<Estado, { texto: string; clase: string; barra: string }> = {
  en_curso: { texto: 'En curso', clase: 'text-emerald-700 dark:text-emerald-400', barra: 'bg-teal-500' },
  bloqueado: { texto: 'Bloqueado', clase: 'text-red-700 dark:text-red-400', barra: 'bg-red-500' },
  finalizado: { texto: 'Finalizado', clase: 'text-slate-600 dark:text-slate-300', barra: 'bg-teal-500' },
  vencido: { texto: 'Tiempo agotado', clase: 'text-amber-700 dark:text-amber-400', barra: 'bg-amber-500' },
  sin_iniciar: { texto: 'Sin iniciar', clase: 'text-slate-500 dark:text-slate-400', barra: 'bg-slate-400' },
  desconocido: { texto: 'Estado no disponible', clase: 'text-slate-500 dark:text-slate-400', barra: 'bg-slate-400' },
};

function formatoFecha(valor?: string | null) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? '—' : fecha.toLocaleString('es-BO');
}

function limiteMs(r: RendicionSeguridadDocente): number | null {
  if (!r.fecha_limite) return null;
  const limite = Date.parse(r.fecha_limite);
  return Number.isFinite(limite) ? limite : null;
}

function estaVencida(r: RendicionSeguridadDocente, ahora: number) {
  const limite = limiteMs(r);
  return r.vencida === true || (limite !== null && ahora >= limite);
}

function estadoDe(r: RendicionSeguridadDocente | null, ahora: number): Estado {
  if (!r) return 'sin_iniciar';
  if (r.estado === 'enviada' || r.estado === 'corregida') return 'finalizado';
  if (r.estado !== 'en_curso') return 'desconocido';
  if (r.bloqueada_seguridad_en) return 'bloqueado';
  if (estaVencida(r, ahora)) return 'vencido';
  return 'en_curso';
}

function avanceDe(r: RendicionSeguridadDocente | null): number | null {
  if (!r || typeof r.total_preguntas !== 'number' || r.total_preguntas <= 0 ||
      typeof r.preguntas_respondidas !== 'number' ||
      !Number.isFinite(r.total_preguntas) || !Number.isFinite(r.preguntas_respondidas)) return null;
  return Math.max(0, Math.min(100, Math.round(r.preguntas_respondidas / r.total_preguntas * 100)));
}

function tiempoRestante(r: RendicionSeguridadDocente, ahora: number) {
  if (r.estado === 'enviada' || r.estado === 'corregida') return 'Finalizado';
  const limite = limiteMs(r);
  if (estaVencida(r, ahora)) return '00:00:00';
  if (limite === null) return '—';
  const segundos = Math.max(0, Math.ceil((limite - ahora) / 1000));
  return [Math.floor(segundos / 3600), Math.floor(segundos / 60) % 60, segundos % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}

function descripcionEvento(tipo: string) {
  switch (tipo) {
    case 'pestana_oculta': return 'Pestaña de la evaluación oculta';
    case 'ventana_sin_foco': return 'Ventana sin foco';
    case 'desbloqueo_docente': return 'Desbloqueo autorizado por docente';
    default: return tipo;
  }
}

function Barra({ valor, clase = 'bg-teal-500', etiqueta }: {
  valor: number; clase?: string; etiqueta: string;
}) {
  return (
    <div role="progressbar" aria-label={etiqueta} aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100}
      className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
      <div className={`h-full rounded-full transition-[width] duration-500 ${clase}`} style={{ width: `${valor}%` }} />
    </div>
  );
}

// La key reinicia el estado si se navega a otra evaluación.
export default function SeguridadEvaluacionDocentePage() {
  const { id } = useParams<{ id: string }>();
  const examenId = Number(id);
  if (!Number.isSafeInteger(examenId) || examenId <= 0) {
    return <p role="alert" className="p-6 text-sm text-red-700 dark:text-red-300">Evaluación inválida.</p>;
  }
  return <MonitorEvaluacion key={examenId} examenId={examenId} />;
}

function MonitorEvaluacion({ examenId }: { examenId: number }) {
  const [datos, setDatos] = useState<ResumenSeguridadDocente | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [detalle, setDetalle] = useState<number | null>(null);
  const [desbloqueando, setDesbloqueando] = useState<number | null>(null);
  const [porDesbloquear, setPorDesbloquear] = useState<{ id: number; nombre: string } | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());
  const desfaseServidor = useRef(0);
  const ultimaConsulta = useRef(0);
  const toast = useToast();

  // Solo actualiza el reloj visual. No consulta el backend cada segundo.
  useEffect(() => {
    const intervalo = setInterval(() => setAhora(Date.now() + desfaseServidor.current), 1000);
    return () => clearInterval(intervalo);
  }, []);

  const recargar = useCallback(async (silenciosa = false) => {
    const consulta = ++ultimaConsulta.current;
    if (!silenciosa) {
      setCargando(true);
      setError('');
    }
    try {
      const resultado = await evaluacionesService.getSeguridadRendiciones(examenId);
      if (consulta !== ultimaConsulta.current) return;
      const local = Date.now();
      const servidor = resultado.tiempo_servidor ? Date.parse(resultado.tiempo_servidor) : NaN;
      // Aproximación del reloj del servidor, corregida en cada consulta.
      desfaseServidor.current = Number.isFinite(servidor) ? servidor - local : 0;
      setAhora(local + desfaseServidor.current);
      setDatos(resultado);
      setError('');
    } catch (err) {
      if (consulta === ultimaConsulta.current) {
        setError(mensajeDeError(err, 'No se pudo consultar el monitoreo.'));
      }
    } finally {
      if (consulta === ultimaConsulta.current) setCargando(false);
    }
  }, [examenId]);

  const { conectado } = useMonitoreoEnVivo(examenId, recargar);

  async function desbloquear(estudianteId: number, nombre: string) {
    if (desbloqueando !== null) return;
    setDesbloqueando(estudianteId);
    setError('');
    try {
      await evaluacionesService.desbloquearRendicion(examenId, estudianteId);
      await recargar(true);
      toast.exito('Rendición desbloqueada', `${nombre}: solicitud procesada. Se conserva el historial de eventos.`);
    } catch (err) {
      const mensaje = mensajeDeError(err, 'No se pudo desbloquear la rendición.');
      setError(mensaje);
      toast.error('No se pudo desbloquear', mensaje);
    } finally {
      setDesbloqueando(null);
      setPorDesbloquear(null);
    }
  }

  // Unificar asignados sin iniciar y rendiciones existentes, sin duplicados.
  const porId = new Map<number, Fila>();
  for (const e of datos?.estudiantes_sin_iniciar ?? []) {
    porId.set(e.estudiante_id, { ...e, rendicion: null });
  }
  for (const r of datos?.rendiciones ?? []) {
    porId.set(r.estudiante_id, { estudiante_id: r.estudiante_id, nombre_completo: r.nombre_completo, rendicion: r });
  }
  const filas = [...porId.values()].sort((a, b) => a.nombre_completo.localeCompare(b.nombre_completo, 'es'));
  // Los históricos desasignados permanecen visibles, pero no alteran los indicadores actuales.
  const actuales = filas.filter(f => f.rendicion?.asignado_actualmente !== false);
  const estados = actuales.map(f => estadoDe(f.rendicion, ahora));
  const totalAsignados = datos?.total_asignados ?? actuales.length;
  const sinIniciar = estados.filter(e => e === 'sin_iniciar').length;
  const vencidos = estados.filter(e => e === 'vencido').length;
  const indicadores = [
    { titulo: 'Estudiantes', valor: totalAsignados, clase: 'text-slate-900 dark:text-slate-100' },
    { titulo: 'En curso', valor: estados.filter(e => e === 'en_curso').length, clase: ESTADOS.en_curso.clase },
    { titulo: 'Finalizaron', valor: estados.filter(e => e === 'finalizado').length, clase: 'text-slate-900 dark:text-slate-100' },
    { titulo: 'Bloqueados', valor: estados.filter(e => e === 'bloqueado').length, clase: ESTADOS.bloqueado.clase },
  ];

  // Promedio ponderado por preguntas asignadas de las rendiciones iniciadas actuales.
  // No se inventa un 0% para rendiciones cuyo progreso aún no llegó.
  let totalPreguntas = 0;
  let totalRespondidas = 0;
  let rendicionesConProgreso = 0;
  for (const f of actuales) {
    const r = f.rendicion;
    if (!r || avanceDe(r) === null) continue;
    const total = r.total_preguntas ?? 0;
    totalPreguntas += total;
    totalRespondidas += Math.max(0, Math.min(total, r.preguntas_respondidas ?? 0));
    rendicionesConProgreso++;
  }
  const progresoGeneral = totalPreguntas > 0 ? Math.round(totalRespondidas / totalPreguntas * 100) : null;
  const eventos = (datos?.rendiciones ?? []).flatMap(r => r.eventos.map(e => ({ ...e, estudiante_id: r.estudiante_id, nombre: r.nombre_completo })))
    .sort((a, b) => Date.parse(b.fecha_hora) - Date.parse(a.fecha_hora));

  return (
    <main className="@container mx-auto w-full min-w-0 max-w-[1600px] space-y-5 p-3 sm:p-6">
      <AccesosEvaluacion examenId={examenId} actual="seguridad" />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Monitoreo en vivo</h1>
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${conectado ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'}`}>
              {conectado ? <Radio className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {conectado ? 'En vivo' : 'Sin conexión en vivo'}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{datos?.titulo ?? `Evaluación #${examenId}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <BotonVolver href={`/docente/evaluaciones/${examenId}/calificaciones`}>Volver al resumen</BotonVolver>
          <button type="button" onClick={() => void recargar()} disabled={cargando}
            className="rounded-lg border border-slate-200 bg-card px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800">
            Actualizar
          </button>
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300">{error}{datos ? ' Se muestran los últimos datos recibidos.' : ''}</p>}
      {cargando && !datos && <p role="status" className="text-sm text-slate-500 dark:text-slate-400">Cargando monitoreo…</p>}

      {datos && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-card p-4 shadow-sm dark:border-slate-800 sm:p-5">
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            {indicadores.map(i => (
              <div key={i.titulo} className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/50">
                <p className={`text-2xl font-semibold tabular-nums ${i.clase}`}>{i.valor}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{i.titulo}</p>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-slate-800 dark:text-slate-200">Progreso general</h2>
              <strong className="text-sm tabular-nums text-slate-900 dark:text-slate-100">{progresoGeneral === null ? '—' : `${progresoGeneral}%`}</strong>
            </div>
            {progresoGeneral !== null ? <Barra valor={progresoGeneral} etiqueta="Progreso general" /> : <p className="text-xs text-slate-500 dark:text-slate-400">Aún no hay datos de progreso.</p>}
            <p className="text-xs text-slate-500 dark:text-slate-400">{rendicionesConProgreso} rendiciones con progreso · {sinIniciar} sin iniciar{vencidos > 0 ? ` · ${vencidos} con tiempo agotado` : ''}</p>
          </div>

          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Estudiantes</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">{filas.length} registros</span>
            </div>
            {filas.length === 0 ? <p className="py-3 text-sm text-slate-500 dark:text-slate-400">No hay estudiantes para mostrar.</p> : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[550px] text-left text-sm">
                  <thead className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    <tr className="border-b border-slate-200 dark:border-slate-800">
                      <th scope="col" className="w-[34%] pb-3 pr-4 font-medium">Estudiante</th>
                      <th scope="col" className="w-[26%] pb-3 pr-4 font-medium">Progreso</th>
                      <th scope="col" className="pb-3 pr-3 font-medium">Estado</th>
                      <th scope="col" className="pb-3 text-right font-medium">Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filas.map(f => {
                      const r = f.rendicion;
                      const estado = estadoDe(r, ahora);
                      const estilo = ESTADOS[estado];
                      const avance = avanceDe(r);
                      const abierto = detalle === f.estudiante_id;
                      const puedeDesbloquear = r && estado === 'bloqueado' && !estaVencida(r, ahora);
                      return (
                        <Fragment key={f.estudiante_id}>
                          <tr className="border-b border-slate-100 dark:border-slate-800/80">
                            <td className="py-3 pr-4 align-middle">
                              <span className="font-medium text-slate-800 dark:text-slate-100">{f.nombre_completo}</span>
                              {r?.asignado_actualmente === false && <span className="block text-xs text-amber-700 dark:text-amber-400">Ya no asignado</span>}
                            </td>
                            <td className="py-3 pr-4 align-middle">
                              {avance === null ? <span className="text-xs text-slate-500 dark:text-slate-400">—</span> : (
                                <div className="space-y-1.5">
                                  <span className="text-xs tabular-nums text-slate-700 dark:text-slate-300">{avance}%</span>
                                  <Barra valor={avance} clase={estilo.barra} etiqueta={`Progreso de ${f.nombre_completo}`} />
                                </div>
                              )}
                            </td>
                            <td className="py-3 pr-3 align-middle"><span className={`whitespace-nowrap text-xs font-medium ${estilo.clase}`}>{estilo.texto}</span></td>
                            <td className="py-3 align-middle">
                              <div className="flex items-center justify-end gap-1.5">
                                {puedeDesbloquear && <button type="button" onClick={() => setPorDesbloquear({ id: f.estudiante_id, nombre: f.nombre_completo })}
                                  disabled={desbloqueando !== null} className="whitespace-nowrap rounded-lg border border-blue-200 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950/50">
                                  {desbloqueando === f.estudiante_id ? 'Procesando…' : 'Desbloquear'}
                                </button>}
                                <button type="button" aria-label={`${abierto ? 'Ocultar' : 'Ver'} detalles de ${f.nombre_completo}`} aria-expanded={abierto}
                                  onClick={() => setDetalle(abierto ? null : f.estudiante_id)}
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
                                  <ChevronDown className={`h-4 w-4 transition-transform ${abierto ? 'rotate-180' : ''}`} />
                                </button>
                              </div>
                            </td>
                          </tr>
                          {abierto && <tr><td colSpan={4} className="pb-3 pt-2">
                            <div className="space-y-3 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-400">
                              {!r ? <p>El estudiante aún no inició la evaluación.</p> : <>
                                <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                                  <div><dt>Inicio</dt><dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">{formatoFecha(r.fecha_inicio)}</dd></div>
                                  <div><dt>Límite</dt><dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">{formatoFecha(r.fecha_limite)}</dd></div>
                                  <div><dt>Tiempo restante</dt><dd className="mt-1 font-medium tabular-nums text-slate-800 dark:text-slate-200">{tiempoRestante(r, ahora)}</dd></div>
                                  <div><dt>Entrega</dt><dd className="mt-1 font-medium text-slate-800 dark:text-slate-200">{formatoFecha(r.fecha_envio)}</dd></div>
                                </dl>
                                {avance !== null && <p>{r.preguntas_respondidas} de {r.total_preguntas} preguntas respondidas.</p>}
                                {r.bloqueada_seguridad_en && <p className="text-red-700 dark:text-red-300">Bloqueo registrado: {formatoFecha(r.bloqueada_seguridad_en)}{estado === 'bloqueado' && estaVencida(r, ahora) ? ' · El plazo terminó.' : ''}</p>}
                                <div className="border-t border-slate-200 pt-2 dark:border-slate-700">
                                  <p className="mb-1 font-medium">Historial de seguridad ({r.eventos.length})</p>
                                  {r.eventos.length === 0 ? <p>Sin eventos registrados.</p> : <ul className="space-y-1">
                                    {r.eventos.map(e => <li key={e.evento_id}>{formatoFecha(e.fecha_hora)} — {descripcionEvento(e.tipo)}</li>)}
                                  </ul>}
                                </div>
                              </>}
                            </div>
                          </td></tr>}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <details className="group border-t border-slate-200 pt-4 dark:border-slate-800">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-slate-800 dark:text-slate-200 [&::-webkit-details-marker]:hidden">
              <span>Eventos de seguridad <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">{eventos.length}</span></span>
              <ChevronDown className="h-4 w-4 text-slate-500 transition-transform group-open:rotate-180" />
            </summary>
            {eventos.length === 0 ? <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Sin eventos registrados.</p> : (
              <ul className="mt-3 max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                {eventos.map(e => <li key={`${e.estudiante_id}:${e.evento_id}`} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
                  <div><p className={`text-sm font-medium ${e.tipo === 'desbloqueo_docente' ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-300'}`}>{descripcionEvento(e.tipo)}</p><p className="text-xs text-slate-500 dark:text-slate-400">{e.nombre}</p></div>
                  <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">{formatoFecha(e.fecha_hora)}</span>
                </li>)}
              </ul>
            )}
          </details>

          <details className="group border-t border-slate-200 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
              <span>Política de seguridad</span><ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
            </summary>
            <p className="mt-2 font-medium">{datos.bloquear_primer_cambio_pestana ? 'Bloqueo estricto al primer cambio de pestaña detectado' : 'Registro de eventos sin bloqueo automático'}</p>
            <p className="mt-1">Los eventos son indicios técnicos, no pruebas concluyentes de uso de otros programas. El indicador En vivo corresponde a la conexión del docente; En curso indica el estado de la rendición, no la presencia del estudiante.</p>
          </details>
        </section>
      )}

      <ConfirmDialog abierto={porDesbloquear !== null} titulo="¿Autorizar que continúe?" textoConfirmar="Sí, desbloquear"
        procesando={desbloqueando !== null} onCancelar={() => setPorDesbloquear(null)}
        onConfirmar={() => porDesbloquear && void desbloquear(porDesbloquear.id, porDesbloquear.nombre)}>
        <p><strong>{porDesbloquear?.nombre}</strong> podrá continuar si el plazo sigue vigente. Se conserva el historial de eventos.</p>
      </ConfirmDialog>
    </main>
  );
}
