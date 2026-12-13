'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { evaluacionesService } from '../services/evaluaciones.service';
import { AlertTriangle, CheckCircle2, Clock3, RefreshCw } from 'lucide-react';

import { useToast } from '@/components/ui/ToastProvider';
import { ROUTES } from '@/constants/routes';
import { seguridadPausada } from '@/lib/pausa-seguridad';
import { useTiempoRendicion } from '../hooks/useTiempoRendicion';

type TipoEventoSeguridad = 'pestana_oculta' | 'ventana_sin_foco';

function formatearTiempo(segundos: number | null): string {
  if (segundos === null) return 'Sin límite configurado';

  const horas = Math.floor(segundos / 3600);
  const minutos = Math.floor((segundos % 3600) / 60);
  const restantes = segundos % 60;
  const mm = String(minutos).padStart(2, '0');
  const ss = String(restantes).padStart(2, '0');

  return horas > 0
    ? `${String(horas).padStart(2, '0')}:${mm}:${ss}`
    : `${mm}:${ss}`;
}

/**
 * Envuelve la pantalla de rendición SIN modificar su autoguardado.
 * La interfaz de respuestas solo se monta cuando el backend confirma acceso.
 */
export default function ControlTiempoRendicion({
  examenId,
  children,
}: {
  examenId: number;
  children: ReactNode;
}) {
  const {
    estado,
    cargando,
    error,
    segundosRestantes,
    bloqueada,
    reintentar,
  } = useTiempoRendicion(examenId);

  // El hook del tiempo conserva su contrato anterior; el backend devuelve
  // metadatos de seguridad adicionales en el mismo endpoint de estado.
  const seguridad = estado as (typeof estado & {
    bloquear_primer_cambio_pestana?: boolean;
    bloqueada_seguridad?: boolean;
  }) | null;
  const estricto = seguridad?.bloquear_primer_cambio_pestana === true;
  const bloqueadaEnServidor = seguridad?.bloqueada_seguridad === true && seguridad?.estado === 'en_curso';
  // Avisos flotantes sobre el tiempo (se muestran una sola vez cada uno).
  const toast = useToast();
  const avisoCincoMinutos = useRef(false);
  const avisoTiempoTerminado = useRef(false);
  const [bloqueoLocal, setBloqueoLocal] = useState<
    'ninguno' | 'registrando' | 'confirmado' | 'error'
  >('ninguno');
  const enviandoEvento = useRef(false);
  const tipoEventoPendiente = useRef<TipoEventoSeguridad>('pestana_oculta');
  const [ultimoTipoEvento, setUltimoTipoEvento] = useState<TipoEventoSeguridad | null>(null);

  const registrarEvento = useCallback(async (tipo: TipoEventoSeguridad) => {
    if (enviandoEvento.current) return;
    tipoEventoPendiente.current = tipo;
    setUltimoTipoEvento(tipo);
    enviandoEvento.current = true;
    if (estricto) setBloqueoLocal('registrando');
    try {
      const respuesta = await evaluacionesService.registrarEventoSeguridad(examenId, tipo);
      if (respuesta.bloqueada_seguridad) {
        setBloqueoLocal('confirmado');
      } else {
        setBloqueoLocal('ninguno');
      }
    } catch {
      // No afirmamos que el servidor bloqueó si no contestó. Sin embargo,
      // en modo estricto detenemos la interfaz hasta confirmar el evento.
      setBloqueoLocal(estricto ? 'error' : 'ninguno');
    } finally {
      enviandoEvento.current = false;
    }
  }, [examenId, estricto]);

  useEffect(() => {
    if (!seguridad || seguridad.estado !== 'en_curso' || bloqueada ||
        bloqueadaEnServidor || bloqueoLocal !== 'ninguno') return;

    // Dos eventos diferentes:
    // - visibilitychange: el documento deja de estar visible.
    // - blur: la ventana pierde el foco (puede seguir visible en pantalla).
    // No usamos blur sobre inputs individuales: escuchamos el evento de Window.
    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'hidden') {
        void registrarEvento('pestana_oculta');
      }
    };
    const alPerderFoco = () => {
      // Al abrir la cámara el navegador muestra su aviso de permiso y la ventana
      // pierde el foco: no es que el estudiante se haya ido del examen. La cámara
      // pide una pausa corta y acotada. Cambiar de pestaña NO se pausa nunca.
      if (seguridadPausada()) return;
      if (document.visibilityState === 'visible') {
        // También sucede al seleccionar la barra del navegador o DevTools.
        // El estudiante debe conocer este riesgo ANTES de iniciar.
        void registrarEvento('ventana_sin_foco');
      }
    };
    document.addEventListener('visibilitychange', alCambiarVisibilidad);
    window.addEventListener('blur', alPerderFoco);
    return () => {
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
      window.removeEventListener('blur', alPerderFoco);
    };
  }, [seguridad?.estado, bloqueada, bloqueadaEnServidor, bloqueoLocal, registrarEvento]);

  // Duración total del intento (en segundos), si el servidor la informa.
  const totalSegundos =
    estado?.fecha_inicio && estado?.fecha_limite
      ? Math.round(
          (new Date(estado.fecha_limite).getTime() -
            new Date(estado.fecha_inicio).getTime()) /
            1000,
        )
      : null;

  // Cuándo avisar: 5 min en exámenes largos, 1 min en los cortos,
  // y nunca en los muy cortos (para no avisar nada más empezar).
  const umbralAviso =
    totalSegundos === null || totalSegundos >= 900
      ? 300
      : totalSegundos >= 180
        ? 60
        : 0;

  // Aviso previo al cierre, una sola vez.
  useEffect(() => {
    if (
      umbralAviso > 0 &&
      segundosRestantes !== null &&
      segundosRestantes > 0 &&
      segundosRestantes <= umbralAviso &&
      !avisoCincoMinutos.current
    ) {
      avisoCincoMinutos.current = true;
      toast.aviso(
        umbralAviso === 300 ? 'Quedan 5 minutos' : 'Queda 1 minuto',
        'Revisa tus respuestas y entrega antes de que termine el tiempo.',
      );
    }
  }, [segundosRestantes, umbralAviso, toast]);

  // ¿El tiempo ya se agotó? (reloj en pantalla o dato del servidor)
  const tiempoAgotado =
    (segundosRestantes !== null && segundosRestantes === 0) ||
    estado?.vencida === true;

  // Aviso único cuando el tiempo se agota.
  useEffect(() => {
    if (tiempoAgotado && !avisoTiempoTerminado.current) {
      avisoTiempoTerminado.current = true;
      toast.aviso(
        'El tiempo terminó',
        'Tu evaluación se cierra y se entrega con las respuestas que quedaron guardadas.',
      );
    }
  }, [tiempoAgotado, toast]);

  if (cargando && estado === null) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-4xl p-3 sm:p-6">
        <div aria-busy="true" role="status" className="rounded-xl border border-border bg-card p-6 text-foreground">
          Comprobando el tiempo de tu evaluación...
        </div>
      </main>
    );
  }

  if (estado === null) {
    return (
      <main className="mx-auto w-full min-w-0 max-w-4xl space-y-4 p-3 sm:p-6">
        <section role="alert" className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-6">
          <h1 className="text-lg font-semibold text-amber-950 dark:text-amber-100">
            No se pudo consultar la rendición
          </h1>
          <p className="mt-2 text-sm text-amber-900 dark:text-amber-100">
            {error || 'No fue posible consultar el estado de la evaluación.'}
          </p>
          <p className="mt-2 text-sm text-amber-900 dark:text-amber-100">
            Comprueba que hayas iniciado la evaluación desde las instrucciones.
          </p>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <button type="button" onClick={reintentar} className="inline-flex items-center gap-2 rounded-lg bg-amber-900 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-950">
              <RefreshCw aria-hidden="true" className="size-4" /> Reintentar
            </button>
            <Link href={ROUTES.estudiante.instruccionesEvaluacion(examenId)} className="rounded-lg border border-amber-400 px-4 py-2 text-sm font-medium text-amber-950 dark:text-amber-100 hover:bg-amber-100">
              Ir a las instrucciones
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (bloqueadaEnServidor || bloqueoLocal !== 'ninguno') {
    const confirmada = bloqueadaEnServidor || bloqueoLocal === 'confirmado';
    return (
      <main className="mx-auto w-full min-w-0 max-w-4xl p-3 sm:p-6">
        <section role="alert" className="rounded-xl border border-amber-300 dark:border-amber-800 bg-card p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <AlertTriangle aria-hidden="true" className="size-8 text-amber-600 dark:text-amber-400" />
            <h1 className="text-xl font-semibold text-foreground">
              {confirmada ? 'Rendición restringida por seguridad' : 'Comprobando evento de seguridad'}
            </h1>
          </div>
          <p className="mt-4 text-sm leading-6 text-foreground">
            {confirmada
              ? ultimoTipoEvento === 'ventana_sin_foco'
                ? 'La ventana del examen perdió el foco y el servidor restringió esta rendición. Tus respuestas guardadas se conservan. Contacta a tu docente.'
                : ultimoTipoEvento === 'pestana_oculta'
                  ? 'La pestaña del examen dejó de estar visible y el servidor restringió esta rendición. Tus respuestas guardadas se conservan. Contacta a tu docente.'
                  : 'El servidor confirmó una restricción de seguridad. Tus respuestas guardadas se conservan. Contacta a tu docente.'
              : 'Se detectó que la ventana del examen dejó de estar activa o visible. No podrás continuar hasta registrar o confirmar el evento con el servidor.'}
          </p>
          {bloqueoLocal === 'error' && (
            <p className="mt-3 text-sm text-amber-900 dark:text-amber-100">
              No se pudo confirmar el registro (posible fallo de conexión). Reintenta antes de seguir.
            </p>
          )}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {bloqueoLocal === 'error' && (
              <button type="button" onClick={() => void registrarEvento(tipoEventoPendiente.current)}
                className="rounded-lg bg-amber-900 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-950">
                Reintentar registro
              </button>
            )}
            <button type="button" onClick={() => window.location.reload()}
              className="rounded-lg border border-input px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted">
              Consultar si el docente desbloqueó
            </button>
            <Link href={ROUTES.estudiante.evaluaciones} className="rounded-lg border border-input px-4 py-2 text-sm font-semibold text-foreground">
              Volver a mis evaluaciones
            </Link>
          </div>
        </section>
      </main>
    );
  }

  if (bloqueada) {
    // 'corregida' también significa que ya se entregó (se corrigió sola).
    const entregada = estado.estado === 'enviada' || estado.estado === 'corregida';
    const titulo = entregada
      ? tiempoAgotado ? 'El tiempo terminó' : 'Evaluación entregada'
      : 'El tiempo terminó';
    const mensaje = entregada
      ? tiempoAgotado
        ? 'Tu evaluación se entregó automáticamente con las respuestas que estaban guardadas. Verás tu nota cuando el docente publique los resultados.'
        : 'Tu evaluación ya fue entregada y no puedes modificar tus respuestas. Verás tu nota cuando el docente publique los resultados.'
      : 'Ya no puedes responder. Estamos cerrando tu evaluación con las respuestas guardadas; esta pantalla se actualiza sola en unos segundos.';

    return (
      <main className="mx-auto w-full min-w-0 max-w-4xl p-3 sm:p-6">
        <section role="status" aria-live="polite" className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            {entregada ? (
              <CheckCircle2 aria-hidden="true" className="size-8 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Clock3 aria-hidden="true" className="size-8 text-amber-600 dark:text-amber-400" />
            )}
            <h1 className="text-xl font-semibold text-foreground">{titulo}</h1>
          </div>
          <p className="mt-4 text-foreground">{mensaje}</p>
          {error && (
            <p role="alert" className="mt-3 text-sm text-amber-800 dark:text-amber-100">
              No fue posible confirmar el estado más reciente: {error}
            </p>
          )}
          <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            {!entregada && (
              <button type="button" onClick={reintentar} className="inline-flex items-center gap-2 rounded-lg border border-input px-4 py-2 text-sm font-semibold text-foreground hover:bg-muted">
                <RefreshCw aria-hidden="true" className="size-4" /> Consultar estado
              </button>
            )}
            <Link href={ROUTES.estudiante.evaluaciones} className="inline-flex items-center rounded-lg bg-brand-dark px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark/90">
              Volver a mis evaluaciones
            </Link>
          </div>
        </section>
      </main>
    );
  }

  const advertencia =
    segundosRestantes !== null && segundosRestantes <= 60;

  return (
    <>
      <div className="sticky top-0 z-30 border-b border-border bg-card/95 px-3 py-2 shadow-sm backdrop-blur sm:px-6 sm:py-3">
        <div className="mx-auto flex w-full min-w-0 max-w-7xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <Clock3 aria-hidden="true" className="size-5" />
            Tiempo disponible
          </div>
          <output
            aria-label="Tiempo restante de la evaluación"
            aria-live="off"
            className={`shrink-0 rounded-lg px-3 py-1.5 font-mono text-lg font-bold tabular-nums sm:text-xl ${
              advertencia
                ? 'bg-red-100 dark:bg-red-900/50 text-red-800 dark:text-red-100'
                : 'bg-secondary text-brand'
            }`}
          >
            {formatearTiempo(segundosRestantes)}
          </output>
        </div>
        {advertencia && (
          <p role="status" className="mx-auto mt-2 max-w-5xl text-sm font-medium text-red-700 dark:text-red-300">
            Queda menos de un minuto. Solo se enviarán las respuestas guardadas en el servidor.
          </p>
        )}
        {error && (
          <p role="alert" className="mx-auto mt-2 flex max-w-5xl items-center gap-2 text-sm text-amber-800 dark:text-amber-100">
            <AlertTriangle aria-hidden="true" className="size-4" />
            Sincronización interrumpida. El backend sigue controlando la hora límite.
          </p>
        )}
      </div>
      {estricto && (
        <p className="border-b border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-4 py-2 text-center text-xs font-medium text-amber-900 dark:text-amber-100">
          Modo estricto activado: cambiar de pestaña o perder el foco de la ventana
          (incluso al usar la barra del navegador) puede bloquear tu evaluación hasta revisión docente.
        </p>
      )}
      {children}
    </>
  );
}





