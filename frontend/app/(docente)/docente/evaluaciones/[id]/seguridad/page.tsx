'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { useToast } from '@/components/ui/ToastProvider';
import AccesosEvaluacion from '@/features/evaluaciones/components/AccesosEvaluacion';
import { evaluacionesService } from '@/features/evaluaciones/services/evaluaciones.service';
import { mensajeDeError } from '@/features/evaluaciones/mensaje-error';
import type { ResumenSeguridadDocente } from '@/features/evaluaciones/types';

function formatoFecha(valor: string | null) {
  if (!valor) return '—';
  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? valor : fecha.toLocaleString('es-BO');
}

export default function SeguridadEvaluacionDocentePage() {
  const { id } = useParams<{ id: string }>();
  const examenId = Number(id);
  const [datos, setDatos] = useState<ResumenSeguridadDocente | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [desbloqueando, setDesbloqueando] = useState<number | null>(null);
  // Estudiante cuyo desbloqueo espera confirmación en el modal.
  const [porDesbloquear, setPorDesbloquear] = useState<{ id: number; nombre: string } | null>(null);
  const toast = useToast();

  const recargar = useCallback(async () => {
    if (!Number.isSafeInteger(examenId) || examenId <= 0) return;
    setCargando(true);
    setError('');
    try {
      setDatos(await evaluacionesService.getSeguridadRendiciones(examenId));
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo consultar los eventos de seguridad.'));
    } finally {
      setCargando(false);
    }
  }, [examenId]);

  useEffect(() => { void recargar(); }, [recargar]);

  async function desbloquear(estudianteId: number, nombre: string) {
    setDesbloqueando(estudianteId);
    setError('');
    try {
      await evaluacionesService.desbloquearRendicion(examenId, estudianteId);
      await recargar();
      toast.exito('Rendición desbloqueada', `${nombre} podrá continuar su evaluación. El historial de eventos se conserva.`);
    } catch (err) {
      const mensaje = mensajeDeError(err, 'No se pudo desbloquear la rendición.');
      setError(mensaje);
      toast.error('No se pudo desbloquear', mensaje);
    } finally {
      setDesbloqueando(null);
      setPorDesbloquear(null);
    }
  }

  if (!Number.isSafeInteger(examenId) || examenId <= 0) {
    return <p role="alert" className="p-6 text-sm text-red-700 dark:text-red-300">Evaluación inválida.</p>;
  }

  return (
    <main className="@container mx-auto w-full min-w-0 max-w-[1600px] space-y-5 p-3 sm:p-6">
      <AccesosEvaluacion examenId={examenId} actual="seguridad" />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">Seguridad de la evaluación</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {datos?.titulo ?? `Evaluación #${examenId}`} · Historial de eventos observados
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/docente/evaluaciones/${examenId}/calificaciones`}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 py-2 text-sm text-slate-700 dark:text-slate-300">
            Volver al resumen
          </Link>
          <button type="button" onClick={() => void recargar()}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 py-2 text-sm text-slate-700 dark:text-slate-300">
            Actualizar
          </button>
        </div>
      </header>
      {error && <p role="alert" className="rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
      {cargando && <p role="status" className="text-sm text-slate-600 dark:text-slate-400">Cargando eventos…</p>}
      {datos && (
        <>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-4 text-sm">
            <strong>Política del examen: </strong>
            {datos.bloquear_primer_cambio_pestana
              ? 'Bloqueo estricto al primer cambio de pestaña detectado'
              : 'Registro de eventos sin bloqueo automático'}
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Los eventos son indicios técnicos, no pruebas concluyentes de uso de otros programas.
            </p>
          </div>
          {datos.rendiciones.length === 0 ? (
            <p className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-4 text-sm text-slate-600 dark:text-slate-400">Todavía no hay rendiciones.</p>
          ) : (
            <div className="space-y-3">
              {datos.rendiciones.map((rendicion) => (
                <section key={rendicion.estudiante_id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-4 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{rendicion.nombre_completo}</h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Estado: {rendicion.estado} · Eventos: {rendicion.eventos.length}
                      </p>
                      {rendicion.bloqueada_seguridad_en && (
                        <p className="mt-1 text-xs font-medium text-amber-800 dark:text-amber-100">
                          Bloqueada desde {formatoFecha(rendicion.bloqueada_seguridad_en)}
                        </p>
                      )}
                    </div>
                    {rendicion.bloqueada_seguridad_en && rendicion.estado === 'en_curso' && (
                      <button type="button"
                        onClick={() => setPorDesbloquear({ id: rendicion.estudiante_id, nombre: rendicion.nombre_completo })}
                        disabled={desbloqueando !== null}
                        className="rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50">
                        {desbloqueando === rendicion.estudiante_id ? 'Desbloqueando…' : 'Desbloquear rendición'}
                      </button>
                    )}
                  </div>
                  {rendicion.eventos.length > 0 && (
                    <div className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-3">
                      <p className="mb-2 text-xs font-medium text-slate-600 dark:text-slate-400">Eventos registrados</p>
                      <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                        {rendicion.eventos.map((evento) => (
                          <li key={evento.evento_id}>
                            {formatoFecha(evento.fecha_hora)} — {evento.tipo === 'pestana_oculta'
                              ? 'Pestaña de la evaluación oculta'
                              : evento.tipo === 'desbloqueo_docente'
                                ? 'Desbloqueo autorizado por docente'
                                : evento.tipo}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>
              ))}
            </div>
          )}
        </>
      )}
      <ConfirmDialog
        abierto={porDesbloquear !== null}
        titulo="¿Autorizar que continúe?"
        textoConfirmar="Sí, desbloquear"
        procesando={desbloqueando !== null}
        onCancelar={() => setPorDesbloquear(null)}
        onConfirmar={() => porDesbloquear && void desbloquear(porDesbloquear.id, porDesbloquear.nombre)}
      >
        <p>
          <strong>{porDesbloquear?.nombre}</strong> podrá seguir rindiendo su evaluación.
          Se conserva el historial de eventos.
        </p>
      </ConfirmDialog>
    </main>
  );
}


