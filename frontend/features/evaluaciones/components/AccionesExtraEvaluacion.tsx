'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import ConfirmDialog from '@/components/ui/ConfirmDialog';
import LinkButton from '@/components/ui/LinkButton';
import { useToast } from '@/components/ui/ToastProvider';
import { ROUTES } from '@/constants/routes';

import { aInputLocal, aIso, formatearFechaHora } from '../configuracion';
import { mensajeDeError } from '../mensaje-error';
import { evaluacionesService } from '../services/evaluaciones.service';
import type { Evaluacion } from '../types';

const BOTON =
    'inline-flex min-h-10 items-center justify-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50';

/**
 * Acciones extra de cada fila de «Mis evaluaciones»:
 *  - Seguridad: acceso directo (antes solo se llegaba desde el asistente).
 *  - Ampliar tiempo: solo en evaluaciones publicadas que no terminaron.
 *  - Reutilizar: crea un borrador nuevo a partir de esta evaluación.
 */
export default function AccionesExtraEvaluacion({
    evaluacion,
    onCambio,
}: {
    evaluacion: Evaluacion;
    /** Se llama cuando algo cambió y la lista debe recargarse. */
    onCambio?: () => void;
}) {
    const router = useRouter();
    const toast = useToast();

    // Hora de referencia fija durante la vida del componente (evita llamar a Date.now() al dibujar).
    const [ahora] = useState(() => Date.now());

    const publicada = evaluacion.estado === 'publicado';
    // Solo se puede ampliar mientras la ventana de la evaluación siga abierta.
    const sigueAbierta =
        publicada &&
        evaluacion.disponible_hasta !== null &&
        new Date(evaluacion.disponible_hasta).getTime() > ahora;

    // --- Reutilizar ---
    const [confirmandoCopia, setConfirmandoCopia] = useState(false);
    const [copiando, setCopiando] = useState(false);

    async function reutilizar() {
        setCopiando(true);
        try {
            const copia = await evaluacionesService.duplicar(evaluacion.examen_id);
            toast.exito(
                'Evaluación creada',
                'Se creó un borrador nuevo con las preguntas y la configuración. Revísalo antes de publicarlo.',
            );
            setConfirmandoCopia(false);
            router.push(ROUTES.docente.evaluacionEditar(copia.examen_id));
        } catch (error) {
            toast.error(
                'No se pudo reutilizar la evaluación',
                mensajeDeError(error, 'Inténtalo de nuevo en unos segundos.'),
            );
        } finally {
            setCopiando(false);
        }
    }

    // --- Ampliar tiempo ---
    const [ampliando, setAmpliando] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [duracion, setDuracion] = useState('');
    const [cierre, setCierre] = useState('');
    const [errorTiempo, setErrorTiempo] = useState('');

    function abrirAmpliar() {
        setDuracion(String(evaluacion.duracion_min ?? ''));
        setCierre(aInputLocal(evaluacion.disponible_hasta));
        setErrorTiempo('');
        setAmpliando(true);
    }

    async function ampliar() {
        const nuevaDuracion = Number(duracion);
        const actualDuracion = evaluacion.duracion_min ?? 0;
        const hayCierre = cierre !== '';
        const cambiaDuracion = Number.isInteger(nuevaDuracion) && nuevaDuracion !== actualDuracion;
        // El campo de fecha no guarda segundos: se compara al minuto para no
        // confundir «sin cambios» con «cierre anterior».
        const minuto = (iso: string | null) =>
            Math.floor(new Date(iso ?? 0).getTime() / 60000);
        const cambiaCierre =
            hayCierre && minuto(aIso(cierre)) !== minuto(evaluacion.disponible_hasta);

        // Validaciones rápidas (el servidor valida de nuevo).
        if (!Number.isInteger(nuevaDuracion) || nuevaDuracion < 5) {
            setErrorTiempo('La duración debe ser un número entero de al menos 5 minutos.');
            return;
        }
        if (nuevaDuracion < actualDuracion) {
            setErrorTiempo(`Solo puedes aumentar la duración (actual: ${actualDuracion} min).`);
            return;
        }
        if (hayCierre && minuto(aIso(cierre)) < minuto(evaluacion.disponible_hasta)) {
            setErrorTiempo('La nueva fecha de cierre no puede ser anterior a la actual.');
            return;
        }
        if (!cambiaDuracion && !cambiaCierre) {
            setErrorTiempo('Cambia la duración o la fecha de cierre para ampliar el tiempo.');
            return;
        }

        setGuardando(true);
        setErrorTiempo('');
        try {
            const resultado = await evaluacionesService.ampliarTiempo(evaluacion.examen_id, {
                ...(cambiaDuracion ? { duracion_min: nuevaDuracion } : {}),
                ...(cambiaCierre ? { disponible_hasta: aIso(cierre) } : {}),
            });
            toast.exito(
                'Tiempo ampliado',
                resultado.rendiciones_en_curso > 0
                    ? `Ahora son ${resultado.duracion_min} min. Los ${resultado.rendiciones_en_curso} estudiantes que rinden ahora reciben el tiempo extra sin reiniciar su intento.`
                    : `Ahora son ${resultado.duracion_min} min y cierra el ${formatearFechaHora(resultado.disponible_hasta)}.`,
            );
            setAmpliando(false);
            onCambio?.();
        } catch (error) {
            setErrorTiempo(mensajeDeError(error, 'No se pudo ampliar el tiempo.'));
        } finally {
            setGuardando(false);
        }
    }

    return (
        <>
            {publicada && (
                <LinkButton
                    href={`/docente/evaluaciones/${evaluacion.examen_id}/seguridad`}
                    variante="suave"
                    className="min-h-10 px-3 text-xs"
                >
                    Seguridad
                </LinkButton>
            )}

            {sigueAbierta && (
                <button type="button" onClick={abrirAmpliar} className={BOTON}>
                    Ampliar tiempo
                </button>
            )}

            <button type="button" onClick={() => setConfirmandoCopia(true)} className={BOTON}>
                Reutilizar
            </button>

            <ConfirmDialog
                abierto={confirmandoCopia}
                titulo="¿Crear una evaluación a partir de esta?"
                textoConfirmar="Sí, crear borrador"
                procesando={copiando}
                onCancelar={() => setConfirmandoCopia(false)}
                onConfirmar={() => void reutilizar()}
            >
                <p>
                    Se creará un <strong>borrador nuevo</strong> con las preguntas, los puntajes y la
                    configuración de «{evaluacion.titulo ?? 'esta evaluación'}».
                </p>
                <p>
                    No se copian las fechas, las entregas ni los resultados, y la evaluación original no
                    cambia. Podrás modificar todo antes de publicar.
                </p>
            </ConfirmDialog>

            <ConfirmDialog
                abierto={ampliando}
                titulo="Ampliar el tiempo de la evaluación"
                textoConfirmar="Ampliar tiempo"
                procesando={guardando}
                onCancelar={() => setAmpliando(false)}
                onConfirmar={() => void ampliar()}
            >
                <p>
                    Solo se puede <strong>aumentar</strong> el tiempo. Los estudiantes que ya
                    empezaron reciben el tiempo extra sin reiniciar su intento.
                </p>

                <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed">
                    <p>
                        <strong className="text-foreground">Duración</strong>: minutos que tiene cada
                        estudiante para responder desde que entra.
                    </p>
                    <p className="mt-1">
                        <strong className="text-foreground">Cierre</strong>: hasta cuándo se puede
                        entrar. Nadie puede seguir rindiendo después del cierre, aunque le queden
                        minutos de su duración.
                    </p>
                </div>

                <div className="mt-3">
                    <label htmlFor="ampliar-duracion" className="block text-sm font-medium text-foreground">
                        Duración por estudiante (minutos)
                    </label>
                    <input
                        id="ampliar-duracion"
                        type="number"
                        min={evaluacion.duracion_min ?? 5}
                        value={duracion}
                        onChange={(evento) => setDuracion(evento.target.value)}
                        className="mt-1 block min-h-11 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground"
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                        {[5, 10, 15, 30].map((extra) => (
                            <button
                                key={extra}
                                type="button"
                                onClick={() =>
                                    setDuracion(String((evaluacion.duracion_min ?? 0) + extra))
                                }
                                className={BOTON}
                            >
                                +{extra} min
                            </button>
                        ))}
                    </div>
                </div>

                <div className="mt-3">
                    <label htmlFor="ampliar-cierre" className="block text-sm font-medium text-foreground">
                        Cierre de la evaluación
                    </label>
                    <input
                        id="ampliar-cierre"
                        type="datetime-local"
                        value={cierre}
                        onChange={(evento) => setCierre(evento.target.value)}
                        className="mt-1 block min-h-11 w-full rounded-lg border border-input bg-card px-3 text-sm text-foreground"
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                        {[
                            { etiqueta: '+15 min', minutos: 15 },
                            { etiqueta: '+30 min', minutos: 30 },
                            { etiqueta: '+1 hora', minutos: 60 },
                            { etiqueta: '+1 día', minutos: 1440 },
                        ].map(({ etiqueta, minutos }) => (
                            <button
                                key={etiqueta}
                                type="button"
                                onClick={() => {
                                    const base = evaluacion.disponible_hasta
                                        ? new Date(evaluacion.disponible_hasta)
                                        : new Date(ahora);
                                    base.setMinutes(base.getMinutes() + minutos);
                                    setCierre(aInputLocal(base.toISOString()));
                                }}
                                className={BOTON}
                            >
                                {etiqueta}
                            </button>
                        ))}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                        Si solo subes la duración, el cierre sigue igual: quien entre tarde tendrá
                        menos minutos reales.
                    </p>
                </div>

                {errorTiempo && (
                    <p role="alert" className="mt-3 rounded-md bg-red-50 p-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">
                        {errorTiempo}
                    </p>
                )}
            </ConfirmDialog>
        </>
    );
}
