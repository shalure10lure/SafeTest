'use client';

import { useId, useState, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

import type { TipoRespuestaPregunta } from '../types';

interface VistaPreviaRespuestaProps {
    tipo: TipoRespuestaPregunta;
    enunciado?: string;
    /** Textos de las opciones (solo para opción única y múltiple). */
    opciones?: string[];
    /** Contenido especializado (imágenes, tablas, fórmulas) que sigue al enunciado. */
    recursos?: ReactNode;
    /** Oculta el texto explicativo (para listas largas de propuestas). */
    compacto?: boolean;
}

const OPCIONES_VERDADERO_FALSO = ['Verdadero', 'Falso'];

const INSTRUCCION: Record<TipoRespuestaPregunta, string> = {
    opcion_unica: 'Selecciona una opción.',
    opcion_multiple: 'Selecciona una o más opciones.',
    verdadero_falso: 'Indica si la afirmación es verdadera o falsa.',
    desarrollo: 'Escribe tu respuesta.',
    numerica: 'Ingresa un valor numérico.',
};

/**
 * Muestra cómo respondería el estudiante según el tipo de pregunta.
 *
 * Es solo una vista previa: la interacción no se guarda y nunca revela la
 * respuesta correcta. Pensado para reutilizarse en la pantalla de respuesta
 * del estudiante (HU-22).
 */
export default function VistaPreviaRespuesta({
    tipo,
    enunciado = '',
    opciones = [],
    recursos,
    compacto = false,
}: VistaPreviaRespuestaProps) {
    const nombre = useId();
    const [seleccion, setSeleccion] = useState<number[]>([]);
    const [texto, setTexto] = useState('');
    const [numero, setNumero] = useState('');

    const esMultiple = tipo === 'opcion_multiple';
    const usaLista =
        tipo === 'opcion_unica' ||
        tipo === 'opcion_multiple' ||
        tipo === 'verdadero_falso';

    const lista =
        tipo === 'verdadero_falso' ? OPCIONES_VERDADERO_FALSO : opciones;

    function alternar(indice: number) {
        setSeleccion((previa) => {
            if (!esMultiple) return [indice];

            return previa.includes(indice)
                ? previa.filter((item) => item !== indice)
                : [...previa, indice];
        });
    }

    return (
        <section
            aria-labelledby="vista-previa-titulo"
            className="rounded-xl border border-dashed border-primary/30 bg-secondary/40 p-4 sm:p-5"
        >
            <h2
                id="vista-previa-titulo"
                className="text-xs font-semibold tracking-wide text-secondary-foreground uppercase"
            >
                Vista previa para el estudiante
            </h2>

            {!compacto && (
                <p className="mt-1 text-xs text-muted-foreground">
                    Así verá el estudiante cómo responder. Es solo una vista previa
                    y no se guarda.
                </p>
            )}

            <div className="mt-4 rounded-lg border border-border bg-card p-4">
                <p className="text-sm font-medium whitespace-pre-line text-foreground">
                    {enunciado.trim() || 'El enunciado aparecerá aquí...'}
                </p>

                {recursos}

                <p className="mt-1 text-xs text-muted-foreground">
                    {INSTRUCCION[tipo]}
                </p>

                {usaLista && (
                    <div className="mt-3 space-y-2">
                        {lista.length === 0 ? (
                            <p className="text-xs text-muted-foreground">
                                Las opciones aparecerán aquí cuando las escribas.
                            </p>
                        ) : (
                            lista.map((texto_opcion, indice) => {
                                const activa = seleccion.includes(indice);

                                return (
                                    <label
                                        key={`${indice}-${texto_opcion}`}
                                        className={cn(
                                            'flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors',
                                            activa
                                                ? 'border-primary bg-secondary text-secondary-foreground'
                                                : 'border-border text-foreground hover:border-input',
                                        )}
                                    >
                                        <input
                                            type={
                                                esMultiple
                                                    ? 'checkbox'
                                                    : 'radio'
                                            }
                                            name={nombre}
                                            checked={activa}
                                            onChange={() => alternar(indice)}
                                            className="size-4 accent-primary"
                                        />
                                        {tipo !== 'verdadero_falso' && (
                                            <span
                                                aria-hidden="true"
                                                className="font-semibold text-muted-foreground"
                                            >
                                                {String.fromCharCode(
                                                    65 + indice,
                                                )}
                                                .
                                            </span>
                                        )}
                                        {texto_opcion}
                                    </label>
                                );
                            })
                        )}
                    </div>
                )}

                {tipo === 'desarrollo' && (
                    <textarea
                        value={texto}
                        onChange={(evento) => setTexto(evento.target.value)}
                        rows={4}
                        aria-label="Vista previa: respuesta del estudiante"
                        placeholder="Escribe tu respuesta aquí..."
                        className="mt-3 w-full resize-y rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                    />
                )}

                {tipo === 'numerica' && (
                    <input
                        type="number"
                        step="any"
                        value={numero}
                        onChange={(evento) => setNumero(evento.target.value)}
                        aria-label="Vista previa: respuesta numérica del estudiante"
                        placeholder="Ej. 2.5"
                        className="mt-3 min-h-11 w-full min-w-0 max-w-xs rounded-lg border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                    />
                )}
            </div>
        </section>
    );
}


