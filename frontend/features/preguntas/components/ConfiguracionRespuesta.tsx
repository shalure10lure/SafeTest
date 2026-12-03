'use client';

import { cn } from '@/lib/utils';

import { infoTipoPreguntaFormulario } from '../tipos';
import type {
    ErroresConfiguracion,
    OpcionFormulario,
    TipoRespuestaPregunta,
} from '../types';

import Campo from './Campo';

interface ConfiguracionRespuestaProps {
    tipo: TipoRespuestaPregunta;
    opciones: OpcionFormulario[];
    respuestaBooleana: 'verdadero' | 'falso' | '';
    valorCorrecto: string;
    tolerancia: string;
    solucionReferencia: string;
    errores: ErroresConfiguracion;
    mostrarErrores: boolean;
    onCambiarOpcion: (id: string, texto: string) => void;
    onMarcarCorrecta: (id: string) => void;
    onCambiarBooleana: (valor: 'verdadero' | 'falso') => void;
    onCambiarValorCorrecto: (valor: string) => void;
    onCambiarTolerancia: (valor: string) => void;
    onCambiarSolucionReferencia: (valor: string) => void;
    onAgregarOpcion?: () => void;
    onEliminarOpcion?: (id: string) => void;
    maxLengthSolucion?: number;
}

const ENTRADA =
    'h-9 w-full rounded-lg border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground';

export default function ConfiguracionRespuesta({
    tipo,
    opciones,
    respuestaBooleana,
    valorCorrecto,
    tolerancia,
    solucionReferencia,
    errores,
    mostrarErrores,
    onCambiarOpcion,
    onMarcarCorrecta,
    onCambiarBooleana,
    onCambiarValorCorrecto,
    onCambiarTolerancia,
    onCambiarSolucionReferencia,
    onAgregarOpcion,
    onEliminarOpcion,
    maxLengthSolucion = 5_000,
}: ConfiguracionRespuestaProps) {
    const info = infoTipoPreguntaFormulario(tipo);
    const errorOpciones = mostrarErrores ? errores.opciones : '';
    const errorBooleana = mostrarErrores ? errores.booleana : '';
    const errorValorCorrecto = mostrarErrores ? errores.valorCorrecto : '';
    const errorTolerancia = mostrarErrores ? errores.tolerancia : '';

    return (
        <section
            aria-labelledby="configuracion-respuesta"
            className="@container min-w-0 rounded-xl border border-border bg-muted/60 p-4 sm:p-5"
        >
            <h2
                id="configuracion-respuesta"
                className="text-xs font-semibold tracking-wide text-muted-foreground uppercase"
            >
                Configuración de respuesta — {info.label}
            </h2>

            {tipo === 'opcion_unica' || tipo === 'opcion_multiple' ? (
                <div className="mt-4">
                    <div className="grid gap-3 @min-[540px]:grid-cols-2">
                        {opciones.map((opcion, indice) => {
                            const letra = String.fromCharCode(65 + indice);
                            const esUnica = tipo === 'opcion_unica';

                            return (
                                <div
                                    key={opcion.id}
                                    className="flex flex-wrap items-center gap-2"
                                >
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                                            opcion.correcta
                                                ? 'bg-accent text-primary'
                                                : 'bg-muted text-muted-foreground',
                                        )}
                                    >
                                        {letra}
                                    </span>

                                    <input
                                        id={`opcion-${opcion.id}`}
                                        type="text"
                                        value={opcion.texto}
                                        onChange={(evento) =>
                                            onCambiarOpcion(
                                                opcion.id,
                                                evento.target.value,
                                            )
                                        }
                                        maxLength={500}
                                        placeholder={`Opción ${letra}`}
                                        aria-label={`Texto de la opción ${letra}`}
                                        aria-invalid={Boolean(
                                            errorOpciones &&
                                                opcion.correcta &&
                                                !opcion.texto.trim(),
                                        )}
                                        className={cn(
                                            ENTRADA,
                                            'min-w-0 flex-1',
                                            errorOpciones
                                                ? 'border-red-300 dark:border-red-800'
                                                : 'border-border',
                                        )}
                                    />

                                    <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground">
                                        <input
                                            type={esUnica ? 'radio' : 'checkbox'}
                                            name={
                                                esUnica
                                                    ? 'respuesta-correcta'
                                                    : undefined
                                            }
                                            checked={opcion.correcta}
                                            onChange={() =>
                                                onMarcarCorrecta(opcion.id)
                                            }
                                            aria-label={`Marcar opción ${letra} como correcta`}
                                            className="size-4 accent-primary"
                                        />
                                        Correcta
                                    </label>
                                    {onEliminarOpcion && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                onEliminarOpcion(opcion.id)
                                            }
                                            disabled={opciones.length <= 2}
                                            aria-label={`Eliminar opción ${letra}`}
                                            className="shrink-0 text-xs text-red-600 dark:text-red-400 hover:underline disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                            Eliminar
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {onAgregarOpcion && (
                        <button
                            type="button"
                            onClick={onAgregarOpcion}
                            className="mt-3 text-xs font-medium text-primary hover:underline"
                        >
                            Agregar opción
                        </button>
                    )}

                    <p className="mt-3 text-xs text-muted-foreground">{info.ayuda}</p>

                    {errorOpciones && (
                        <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
                            {errorOpciones}
                        </p>
                    )}
                </div>
            ) : null}

            {tipo === 'verdadero_falso' ? (
                <div className="mt-4">
                    <fieldset>
                        <legend className="sr-only">
                            Respuesta correcta de la pregunta
                        </legend>

                        <div className="flex flex-wrap gap-3">
                            {(['verdadero', 'falso'] as const).map((valor) => (
                                <label
                                    key={valor}
                                    className={cn(
                                        'flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors',
                                        respuestaBooleana === valor
                                            ? 'border-primary bg-secondary text-secondary-foreground'
                                            : 'border-border bg-card text-foreground hover:border-input',
                                    )}
                                >
                                    <input
                                        type="radio"
                                        name="respuesta-booleana"
                                        value={valor}
                                        checked={respuestaBooleana === valor}
                                        onChange={() =>
                                            onCambiarBooleana(valor)
                                        }
                                        className="size-4 accent-primary"
                                    />
                                    {valor === 'verdadero'
                                        ? 'Verdadero'
                                        : 'Falso'}
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    <p className="mt-3 text-xs text-muted-foreground">{info.ayuda}</p>

                    {errorBooleana && (
                        <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
                            {errorBooleana}
                        </p>
                    )}
                </div>
            ) : null}

            {tipo === 'desarrollo' ? (
                <div className="mt-4">
                    <Campo
                        id="solucion-referencia"
                        etiqueta="Solución de referencia"
                        opcional
                        ayuda="Se guarda como rúbrica para orientar la corrección."
                    >
                        <textarea
                            id="solucion-referencia"
                            value={solucionReferencia}
                            onChange={(evento) =>
                                onCambiarSolucionReferencia(
                                    evento.target.value,
                                )
                            }
                            rows={3}
                            maxLength={maxLengthSolucion}
                            placeholder="Describe la respuesta esperada o los criterios de corrección..."
                            aria-describedby="solucion-referencia-descripcion"
                            className="w-full resize-y rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                        />
                    </Campo>
                </div>
            ) : null}

            {tipo === 'numerica' ? (
                <div className="mt-4 grid gap-4 @min-[540px]:grid-cols-2">
                    <Campo
                        id="valor-correcto"
                        etiqueta="Valor correcto"
                        error={errorValorCorrecto}
                    >
                        <input
                            id="valor-correcto"
                            type="number"
                            step="any"
                            value={valorCorrecto}
                            onChange={(evento) =>
                                onCambiarValorCorrecto(evento.target.value)
                            }
                            placeholder="Ej. 2.5"
                            aria-invalid={Boolean(errorValorCorrecto)}
                            aria-describedby="valor-correcto-descripcion"
                            className={cn(
                                ENTRADA,
                                errorValorCorrecto
                                    ? 'border-red-300 dark:border-red-800'
                                    : 'border-border',
                            )}
                        />
                    </Campo>

                    <Campo
                        id="tolerancia"
                        etiqueta="Tolerancia"
                        opcional
                        error={errorTolerancia}
                        ayuda="Margen aceptado alrededor del valor correcto. Por defecto 0."
                    >
                        <input
                            id="tolerancia"
                            type="number"
                            min="0"
                            step="any"
                            value={tolerancia}
                            onChange={(evento) =>
                                onCambiarTolerancia(evento.target.value)
                            }
                            placeholder="0"
                            aria-invalid={Boolean(errorTolerancia)}
                            aria-describedby="tolerancia-descripcion"
                            className={cn(
                                ENTRADA,
                                errorTolerancia
                                    ? 'border-red-300 dark:border-red-800'
                                    : 'border-border',
                            )}
                        />
                    </Campo>
                </div>
            ) : null}
        </section>
    );
}


