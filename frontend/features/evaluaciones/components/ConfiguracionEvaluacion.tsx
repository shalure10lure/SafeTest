'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Eye, List, Shuffle, Zap } from 'lucide-react';

import LinkButton from '@/components/ui/LinkButton';
import { ROUTES } from '@/constants/routes';
import { cn } from '@/lib/utils';

import {
    aInputLocal,
    aIso,
    DURACIONES_RAPIDAS,
    formatearDuracion,
    minutosEntre,
    parsearPuntajeTotal,
} from '../configuracion';
import { useEvaluacion } from '../hooks/useEvaluacion';
import { formatearPuntos } from '../formato';
import { mensajeDeError } from '../mensaje-error';
import { evaluacionesService } from '../services/evaluaciones.service';
import type {
    EvaluacionDetalle,
    ModoEntregaNota,
    OrdenPreguntas,
} from '../types';
import OpcionesRadio, { type OpcionRadio } from './OpcionesRadio';
import SeccionConfiguracion from './SeccionConfiguracion';

const OPCIONES_ORDEN: readonly OpcionRadio<OrdenPreguntas>[] = [
    {
        valor: 'definido',
        titulo: 'Definido',
        descripcion: 'Las preguntas aparecen en el orden establecido.',
        icono: List,
    },
    {
        valor: 'aleatorio',
        titulo: 'Aleatorio',
        descripcion: 'Las preguntas se mezclan para cada estudiante.',
        icono: Shuffle,
    },
];

const OPCIONES_ENTREGA: readonly OpcionRadio<ModoEntregaNota>[] = [
    {
        valor: 'al_publicar',
        titulo: 'Después de revisión docente',
        descripcion: 'Los estudiantes ven su nota cuando revises y publiques.',
        icono: Eye,
    },
    {
        valor: 'inmediata',
        titulo: 'Automática cuando corresponda',
        descripcion:
            'Se publican al cerrar, si todas las preguntas son autocalificables.',
        icono: Zap,
    },
];

const DURACION_POR_DEFECTO = 90;

const ENTRADA =
    'h-10 rounded-lg border bg-card px-3 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600';

function FormularioConfiguracion({ evaluacion }: { evaluacion: EvaluacionDetalle }) {
    const router = useRouter();

    const duracionInicial = evaluacion.duracion_min ?? DURACION_POR_DEFECTO;

    const [orden, setOrden] = useState<OrdenPreguntas>(evaluacion.orden_preguntas);
    const [horas, setHoras] = useState(String(Math.floor(duracionInicial / 60)));
    const [minutos, setMinutos] = useState(String(duracionInicial % 60));
    const [desde, setDesde] = useState(aInputLocal(evaluacion.disponible_desde));
    const [hasta, setHasta] = useState(aInputLocal(evaluacion.disponible_hasta));
    const [entrega, setEntrega] = useState<ModoEntregaNota>(
        evaluacion.modo_entrega_nota,
     );
     const [bloqueoEstricto, setBloqueoEstricto] = useState(
         evaluacion.bloquear_primer_cambio_pestana ?? false,
    );
    const [puntajeTotal, setPuntajeTotal] = useState(
        evaluacion.puntaje_total === null
            ? ''
            : String(evaluacion.puntaje_total),
    );

    const [intento, setIntento] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [errorGuardar, setErrorGuardar] = useState('');

    // ----- Duración -----
    const h = Number(horas);
    const m = Number(minutos);
    const duracionValida =
        Number.isInteger(h) && Number.isInteger(m) && h >= 0 && h <= 12 && m >= 0 && m <= 59;
    const duracionTotal = duracionValida ? h * 60 + m : 0;
    const errorDuracion =
        duracionTotal < 5 || duracionTotal > 720
            ? 'La duración debe ser de entre 5 minutos y 12 horas.'
            : '';

    function fijarDuracion(total: number) {
        setHoras(String(Math.floor(total / 60)));
        setMinutos(String(total % 60));
    }

    // ----- Disponibilidad -----
    const ventana = minutosEntre(desde, hasta);

    let errorDesde = '';
    let errorHasta = '';

    if (!desde) {
        errorDesde = 'Indica la fecha y hora de inicio.';
    }

    if (!hasta) {
        errorHasta = 'Indica la fecha y hora de finalización.';
    } else if (ventana !== null && ventana <= 0) {
        errorHasta = 'La finalización debe ser posterior al inicio.';
    } else if (ventana !== null && duracionTotal > 0 && ventana < duracionTotal) {
        errorHasta = `La ventana (${formatearDuracion(ventana)}) es menor que la duración (${formatearDuracion(duracionTotal)}).`;
    }

    const verErrorDesde = intento && errorDesde !== '';
    const verErrorHasta =
        errorHasta !== '' && (intento || (desde !== '' && hasta !== ''));

    // ----- Puntaje total -----
    const puntajeTotalNumero = parsearPuntajeTotal(puntajeTotal);
    const errorPuntajeTotal =
        puntajeTotal.trim() === ''
            ? 'Indica el puntaje total de la evaluación.'
            : puntajeTotalNumero === null
              ? 'Debe ser un número mayor que cero con un máximo de 2 decimales.'
              : '';

    const totalPreguntas = evaluacion.total_preguntas;
    const repartoPorPregunta =
        puntajeTotalNumero !== null && totalPreguntas > 0
            ? puntajeTotalNumero / totalPreguntas
            : null;

    const hayErrores =
        errorDuracion !== '' ||
        errorDesde !== '' ||
        errorHasta !== '' ||
        errorPuntajeTotal !== '';

    // Al elegir el inicio, se propone un fin acorde con la duración.
    function cambiarDesde(valor: string) {
        setDesde(valor);

        if (valor && !hasta && duracionTotal > 0) {
            const fin = new Date(new Date(valor).getTime() + duracionTotal * 60000);
            setHasta(aInputLocal(fin.toISOString()));
        }
    }

    async function siguiente() {
        setIntento(true);
        setErrorGuardar('');

        if (hayErrores) return;
        if (puntajeTotalNumero === null) return;

        if (new Date(hasta).getTime() <= Date.now()) {
            setErrorGuardar('La fecha de finalización debe ser futura.');
            return;
        }

        setGuardando(true);

        try {
            await evaluacionesService.guardarConfiguracion(evaluacion.examen_id, {
                orden_preguntas: orden,
                duracion_min: duracionTotal,
                disponible_desde: aIso(desde),
                disponible_hasta: aIso(hasta),
                modo_entrega_nota: entrega,
                puntaje_total: puntajeTotalNumero,
                 bloquear_primer_cambio_pestana: bloqueoEstricto,
            });

            router.push(ROUTES.docente.evaluacionAsignacion(evaluacion.examen_id));
        } catch (e) {
            setErrorGuardar(
                mensajeDeError(
                    e,
                    'No se pudo guardar la configuración. Inténtalo de nuevo.',
                ),
            );
            setGuardando(false);
        }
    }

    return (
        <section className="max-w-2xl space-y-4">
            <header>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">Configuración</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Ajusta el comportamiento, la disponibilidad y la publicación de
                    resultados.
                </p>
            </header>

            <SeccionConfiguracion numero={1} titulo="Orden de preguntas">
                <OpcionesRadio
                    nombre="orden-preguntas"
                    etiqueta="Orden de preguntas"
                    valor={orden}
                    opciones={OPCIONES_ORDEN}
                    onCambiar={setOrden}
                />
            </SeccionConfiguracion>

            <SeccionConfiguracion
                numero={2}
                titulo="Duración"
                descripcion="Tiempo máximo que tendrá cada estudiante una vez iniciada la evaluación."
            >
                <div className="flex flex-wrap items-end gap-3">
                    <div>
                        <label
                            htmlFor="cfg-horas"
                            className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                        >
                            Horas
                        </label>
                        <input
                            id="cfg-horas"
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={12}
                            value={horas}
                            onChange={(e) => setHoras(e.target.value)}
                            className={cn(
                                ENTRADA,
                                'w-20 text-center',
                                errorDuracion ? 'border-red-400' : 'border-slate-200 dark:border-slate-800',
                            )}
                        />
                    </div>

                    <span aria-hidden="true" className="pb-2 text-slate-400">
                        :
                    </span>

                    <div>
                        <label
                            htmlFor="cfg-minutos"
                            className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400"
                        >
                            Minutos
                        </label>
                        <input
                            id="cfg-minutos"
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={59}
                            value={minutos}
                            onChange={(e) => setMinutos(e.target.value)}
                            className={cn(
                                ENTRADA,
                                'w-20 text-center',
                                errorDuracion ? 'border-red-400' : 'border-slate-200 dark:border-slate-800',
                            )}
                        />
                    </div>

                    <p className="pb-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                        = {formatearDuracion(duracionTotal)}
                    </p>
                </div>

                <div
                    role="group"
                    aria-label="Duraciones rápidas"
                    className="mt-3 flex flex-wrap gap-2"
                >
                    {DURACIONES_RAPIDAS.map((minutosRapidos) => {
                        const activo = duracionTotal === minutosRapidos;

                        return (
                            <button
                                key={minutosRapidos}
                                type="button"
                                aria-pressed={activo}
                                onClick={() => fijarDuracion(minutosRapidos)}
                                className={cn(
                                    'rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-600',
                                    activo
                                        ? 'bg-blue-600 text-white'
                                        : 'bg-slate-100 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 hover:text-slate-800',
                                )}
                            >
                                {formatearDuracion(minutosRapidos)}
                            </button>
                        );
                    })}
                </div>

                {intento && errorDuracion && (
                    <p className="mt-2 text-xs text-red-600 dark:text-red-400" role="alert">
                        {errorDuracion}
                    </p>
                )}
            </SeccionConfiguracion>

            <SeccionConfiguracion
                numero={3}
                titulo="Puntaje total"
                descripcion="Puntaje máximo que puede obtener cada estudiante en la evaluación."
            >
                <div className="max-w-xs">
                    <label
                        htmlFor="cfg-puntaje-total"
                        className="mb-1 block text-sm font-medium text-slate-900 dark:text-slate-100"
                    >
                        Puntaje total
                    </label>
                    <div className="flex items-center gap-2">
                        <input
                            id="cfg-puntaje-total"
                            type="text"
                            inputMode="decimal"
                            value={puntajeTotal}
                            onChange={(e) => setPuntajeTotal(e.target.value)}
                            placeholder="Ej. 100"
                            aria-invalid={intento && errorPuntajeTotal !== ''}
                            className={cn(
                                ENTRADA,
                                'w-full',
                                intento && errorPuntajeTotal
                                    ? 'border-red-400'
                                    : 'border-slate-200 dark:border-slate-800',
                            )}
                        />
                        <span aria-hidden="true" className="text-sm text-slate-500 dark:text-slate-400">
                            pts
                        </span>
                    </div>
                    {intento && errorPuntajeTotal && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
                            {errorPuntajeTotal}
                        </p>
                    )}
                    {repartoPorPregunta !== null && (
                        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                            Se repartirá automáticamente entre{' '}
                            {totalPreguntas === 1
                                ? 'la pregunta seleccionada'
                                : `las ${totalPreguntas} preguntas seleccionadas`}
                            : {formatearPuntos(repartoPorPregunta)} pts por
                            pregunta.
                            {evaluacion.modo_seleccion === 'manual' &&
                                ' Después podrás ajustar cada una.'}
                        </p>
                    )}
                </div>
            </SeccionConfiguracion>

            <SeccionConfiguracion
                numero={4}
                titulo="Disponibilidad"
                descripcion="Ventana en la que los estudiantes asignados podrán iniciar la evaluación."
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label
                            htmlFor="cfg-desde"
                            className="mb-1 block text-sm font-medium text-slate-900 dark:text-slate-100"
                        >
                            Fecha y hora de inicio
                        </label>
                        <input
                            id="cfg-desde"
                            type="datetime-local"
                            value={desde}
                            onChange={(e) => cambiarDesde(e.target.value)}
                            aria-invalid={verErrorDesde}
                            className={cn(
                                ENTRADA,
                                'w-full',
                                verErrorDesde ? 'border-red-400' : 'border-slate-200 dark:border-slate-800',
                            )}
                        />
                        {verErrorDesde && (
                            <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
                                {errorDesde}
                            </p>
                        )}
                    </div>

                    <div>
                        <label
                            htmlFor="cfg-hasta"
                            className="mb-1 block text-sm font-medium text-slate-900 dark:text-slate-100"
                        >
                            Fecha y hora de finalización
                        </label>
                        <input
                            id="cfg-hasta"
                            type="datetime-local"
                            value={hasta}
                            min={desde || undefined}
                            onChange={(e) => setHasta(e.target.value)}
                            aria-invalid={verErrorHasta}
                            className={cn(
                                ENTRADA,
                                'w-full',
                                verErrorHasta ? 'border-red-400' : 'border-slate-200 dark:border-slate-800',
                            )}
                        />
                        {verErrorHasta && (
                            <p className="mt-1 text-xs text-red-600 dark:text-red-400" role="alert">
                                {errorHasta}
                            </p>
                        )}
                    </div>
                </div>

                {ventana !== null && ventana > 0 && (
                    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        Abierta durante{' '}
                        <strong className="text-slate-900 dark:text-slate-100">
                            {formatearDuracion(ventana)}
                        </strong>
                        .
                    </p>
                )}
            </SeccionConfiguracion>

            <SeccionConfiguracion numero={5} titulo="Publicación de resultados">
                <OpcionesRadio
                    nombre="publicacion-resultados"
                    etiqueta="Publicación de resultados"
                    valor={entrega}
                    opciones={OPCIONES_ENTREGA}
                    onCambiar={setEntrega}
                />
            </SeccionConfiguracion>

             <SeccionConfiguracion
                 numero={6}
                 titulo="Seguridad de la evaluación"
                 descripcion="Controles disponibles en navegadores compatibles. No bloquean otras aplicaciones."
             >
                 <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-card p-4">
                     <input
                         type="checkbox"
                         checked={bloqueoEstricto}
                         onChange={(e) => setBloqueoEstricto(e.target.checked)}
                         className="mt-1 size-4 accent-blue-600"
                     />
                     <span className="space-y-1">
                         <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                             Restringir la rendición al primer cambio de pestaña detectado
                         </span>
                         <span className="block text-xs leading-5 text-slate-600 dark:text-slate-400">
                             Si la pestaña del examen queda oculta, se registra el evento.
                             Con esta opción activa, el estudiante no podrá continuar
                             hasta que el docente desbloquee su rendición. La detección
                             puede fallar o activarse por cambios involuntarios.
                         </span>
                     </span>
                 </label>
             </SeccionConfiguracion>

            {errorGuardar && (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                    {errorGuardar}
                </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <LinkButton href={ROUTES.docente.evaluacionPreguntas(evaluacion.examen_id)}>
                    ← Anterior
                </LinkButton>

                <button
                    type="button"
                    onClick={siguiente}
                    disabled={guardando}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
                >
                    {guardando ? 'Guardando...' : 'Siguiente →'}
                </button>
            </div>
        </section>
    );
}

export default function ConfiguracionEvaluacion({ examenId }: { examenId: number }) {
    const { evaluacion, cargando, error } = useEvaluacion(examenId);

    if (cargando) {
        return (
            <p className="text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
                Cargando evaluación...
            </p>
        );
    }

    if (error || !evaluacion) {
        return (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {error || 'No se pudo cargar la evaluación.'}
            </p>
        );
    }

    if (evaluacion.estado !== 'borrador') {
        return (
            <p className="text-sm text-slate-600 dark:text-slate-400">
                Solo puedes configurar una evaluación en borrador.
                <span className="mt-3 block">
                    <LinkButton href={`/docente/evaluaciones/${examenId}/seguridad`}>
                        Consultar eventos de seguridad →
                    </LinkButton>
                </span>
            </p>
        );
    }

    return <FormularioConfiguracion evaluacion={evaluacion} />;
}

