'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, X } from 'lucide-react';

import { liberarSeguridad, pausarSeguridad } from '@/lib/pausa-seguridad';
import {
    analizarCalidadFoto,
    mensajeCalidadFoto,
    type ResultadoCalidadFoto,
} from '../calidad-foto';

interface Props {
    /** Se llama con la foto ya tomada y confirmada por el estudiante. */
    onCapturar: (archivo: File) => void;
    onCerrar: () => void;
}

const LADO_MAXIMO = 1800;
/** Lado mayor (px) al que se reduce la foto solo para medir su calidad. */
const LADO_ANALISIS = 480;

/**
 * Mide la nitidez y la luz de la foto en una copia reducida.
 * Devuelve null si el navegador no permite leer los píxeles: en ese caso no
 * se bloquea nada y la foto se sube como siempre.
 */
function medirCalidad(lienzo: HTMLCanvasElement): ResultadoCalidadFoto | null {
    try {
        const escala = Math.min(1, LADO_ANALISIS / Math.max(lienzo.width, lienzo.height));
        const reducido = document.createElement('canvas');
        reducido.width = Math.max(1, Math.round(lienzo.width * escala));
        reducido.height = Math.max(1, Math.round(lienzo.height * escala));
        const contexto = reducido.getContext('2d');
        if (!contexto) return null;
        contexto.drawImage(lienzo, 0, 0, reducido.width, reducido.height);
        const { data, width, height } = contexto.getImageData(0, 0, reducido.width, reducido.height);
        return analizarCalidadFoto({ data, width, height });
    } catch {
        return null;
    }
}

/** «03/12/2026, 10:41:05» grabado en la imagen: no es infalible, pero queda a la vista del docente. */
function sello(): string {
    return new Date().toLocaleString('es', { dateStyle: 'short', timeStyle: 'medium' });
}

function mensajeCamara(error: unknown): string {
    const nombre = (error as { name?: string } | null)?.name;
    if (nombre === 'NotAllowedError' || nombre === 'SecurityError') {
        return 'No diste permiso para usar la cámara. Actívalo en tu navegador y vuelve a intentarlo.';
    }
    if (nombre === 'NotFoundError' || nombre === 'OverconstrainedError') {
        return 'No se encontró una cámara en este dispositivo. Usa un celular o un equipo con cámara.';
    }
    return 'No se pudo abrir la cámara. Cierra otras aplicaciones que la usen e inténtalo de nuevo.';
}

/**
 * Toma la foto con la cámara en vivo. No ofrece elegir archivos de la galería:
 * así la imagen se hace en el momento del examen. Necesita HTTPS (o localhost).
 */
export default function CapturaCamara({ onCapturar, onCerrar }: Props) {
    const video = useRef<HTMLVideoElement>(null);
    const flujo = useRef<MediaStream | null>(null);
    const [error, setError] = useState('');
    const [lista, setLista] = useState(false);
    const [previa, setPrevia] = useState<{
        archivo: File;
        url: string;
        calidad: ResultadoCalidadFoto | null;
    } | null>(null);

    const [intento, setIntento] = useState(0);

    const detener = useCallback(() => {
        flujo.current?.getTracks().forEach((pista) => pista.stop());
        flujo.current = null;
    }, []);

    // Abre la cámara; cada «Reintentar» incrementa `intento` y vuelve a empezar.
    useEffect(() => {
        let vigente = true;

        // El aviso de permiso del navegador quita el foco a la ventana unos segundos;
        // eso no cuenta como salir del examen. Cambiar de pestaña sí sigue contando.
        pausarSeguridad();
        // Si la persona tarda en responder el aviso, se renueva la pausa cada 5 s
        // (máximo ~1 minuto) para que no venza antes de que acepte.
        let renovaciones = 0;
        const renovar = window.setInterval(() => {
            renovaciones += 1;
            if (renovaciones > 12) {
                window.clearInterval(renovar);
                return;
            }
            pausarSeguridad();
        }, 5_000);

        const solicitud = navigator.mediaDevices?.getUserMedia
            ? navigator.mediaDevices.getUserMedia({
                  video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } },
                  audio: false,
              })
            : Promise.reject(new Error('sin-camara-api'));

        solicitud
            .then(async (obtenido) => {
                if (!vigente) {
                    obtenido.getTracks().forEach((pista) => pista.stop());
                    return;
                }
                flujo.current = obtenido;
                if (video.current) {
                    video.current.srcObject = obtenido;
                    await video.current.play().catch(() => undefined);
                }
                window.clearInterval(renovar);
                liberarSeguridad();
                setLista(true);
            })
            .catch((fallo: unknown) => {
                window.clearInterval(renovar);
                liberarSeguridad();
                if (!vigente) return;
                setError(
                    (fallo as Error)?.message === 'sin-camara-api'
                        ? 'Tu navegador no permite usar la cámara aquí. Abre la evaluación desde una conexión segura (https).'
                        : mensajeCamara(fallo),
                );
            });

        return () => {
            vigente = false;
            window.clearInterval(renovar);
            detener();
            liberarSeguridad();
        };
    }, [intento, detener]);

    function reintentar() {
        setError('');
        setLista(false);
        setIntento((n) => n + 1);
    }

    useEffect(() => {
        return () => {
            if (previa) URL.revokeObjectURL(previa.url);
        };
    }, [previa]);

    async function tomar() {
        const elemento = video.current;
        if (!elemento || !elemento.videoWidth) return;

        const escala = Math.min(1, LADO_MAXIMO / Math.max(elemento.videoWidth, elemento.videoHeight));
        const ancho = Math.round(elemento.videoWidth * escala);
        const alto = Math.round(elemento.videoHeight * escala);

        const lienzo = document.createElement('canvas');
        lienzo.width = ancho;
        lienzo.height = alto;
        const contexto = lienzo.getContext('2d');
        if (!contexto) {
            setError('No se pudo procesar la foto. Inténtalo de nuevo.');
            return;
        }

        contexto.drawImage(elemento, 0, 0, ancho, alto);

        // Se mide ANTES de grabar el sello de fecha: el texto del sello agrega
        // bordes nítidos y falsearía la medición.
        const calidad = medirCalidad(lienzo);

        const texto = sello();
        const tamano = Math.max(14, Math.round(ancho / 45));
        contexto.font = `600 ${tamano}px sans-serif`;
        const medida = contexto.measureText(texto).width;
        contexto.fillStyle = 'rgba(0,0,0,0.6)';
        contexto.fillRect(ancho - medida - tamano * 1.4, alto - tamano * 2, medida + tamano * 1.4, tamano * 2);
        contexto.fillStyle = '#ffffff';
        contexto.fillText(texto, ancho - medida - tamano * 0.7, alto - tamano * 0.65);

        const blob = await new Promise<Blob | null>((resolver) =>
            lienzo.toBlob(resolver, 'image/jpeg', 0.85),
        );
        if (!blob) {
            setError('No se pudo procesar la foto. Inténtalo de nuevo.');
            return;
        }

        const archivo = new File([blob], `procedimiento-${Date.now()}.jpg`, { type: 'image/jpeg' });
        setPrevia({ archivo, url: URL.createObjectURL(blob), calidad });
    }

    function usar() {
        if (!previa) return;
        detener();
        onCapturar(previa.archivo);
    }

    function cerrar() {
        detener();
        onCerrar();
    }

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Tomar foto del procedimiento"
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-3"
        >
            <div className="flex max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl">
                <div className="flex items-center justify-between border-b border-border px-4 py-3">
                    <h2 className="text-base font-semibold">Foto de tu procedimiento</h2>
                    <button
                        type="button"
                        onClick={cerrar}
                        aria-label="Cerrar cámara"
                        className="inline-flex size-9 items-center justify-center rounded-lg hover:bg-muted"
                    >
                        <X className="size-4" aria-hidden="true" />
                    </button>
                </div>

                <div className="relative flex-1 overflow-hidden bg-black">
                    {error ? (
                        <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center">
                            <p role="alert" className="text-sm text-white">
                                {error}
                            </p>
                            <button
                                type="button"
                                onClick={reintentar}
                                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-white/15 px-4 text-sm font-medium text-white hover:bg-white/25"
                            >
                                <RefreshCw className="size-4" aria-hidden="true" />
                                Reintentar
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local de una foto recién tomada */}
                            {previa && <img src={previa.url} alt="Foto tomada" className="max-h-[65dvh] w-full object-contain" />}
                            <video
                                ref={video}
                                playsInline
                                muted
                                className={`max-h-[65dvh] w-full object-contain ${previa ? 'hidden' : ''}`}
                            />
                        </>
                    )}
                </div>

                {/* Guía de encuadre mientras se apunta la cámara */}
                {lista && !previa && !error && (
                    <p className="border-t border-border bg-muted/40 px-4 py-2 text-xs text-muted-foreground">
                        Acerca la hoja hasta que se lea tu letra, con buena luz y sin reflejos.
                    </p>
                )}

                {/* Aviso de calidad: la foto es el respaldo del trabajo y debe poder leerse */}
                {previa?.calidad && !previa.calidad.ok && (
                    <div
                        role="alert"
                        className="border-t border-border bg-warning-background px-4 py-3 text-sm text-warning"
                    >
                        {mensajeCalidadFoto(previa.calidad.problemas)}
                    </div>
                )}

                {!error && (
                    <div className="flex flex-col gap-2 border-t border-border p-3 sm:flex-row sm:justify-end">
                        {previa ? (
                            <>
                                {/* Con problemas de calidad, «Repetir» pasa a ser la acción principal */}
                                <button
                                    type="button"
                                    onClick={() => setPrevia(null)}
                                    className={
                                        previa.calidad && !previa.calidad.ok
                                            ? 'min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90 sm:order-2'
                                            : 'min-h-11 rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted'
                                    }
                                >
                                    {previa.calidad && !previa.calidad.ok ? 'Repetir foto' : 'Repetir'}
                                </button>
                                <button
                                    type="button"
                                    onClick={usar}
                                    className={
                                        previa.calidad && !previa.calidad.ok
                                            ? 'min-h-11 rounded-lg border border-border px-4 text-sm font-medium hover:bg-muted sm:order-1'
                                            : 'min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90'
                                    }
                                >
                                    {previa.calidad && !previa.calidad.ok ? 'Usar de todos modos' : 'Usar esta foto'}
                                </button>
                            </>
                        ) : (
                            <button
                                type="button"
                                onClick={() => void tomar()}
                                disabled={!lista}
                                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
                            >
                                <Camera className="size-4" aria-hidden="true" />
                                {lista ? 'Tomar foto' : 'Abriendo cámara…'}
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}



