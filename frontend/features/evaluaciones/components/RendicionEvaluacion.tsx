'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, ShieldCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/ToastProvider';
import { Button } from '@/components/ui/button';
import { ROUTES } from '@/constants/routes';

import {
    claveIncisoRendicion,
    usePreguntasRendicion,
} from '../hooks/usePreguntasRendicion';
import { mensajeDeError } from '../mensaje-error';
import { evaluacionesService } from '../services/evaluaciones.service';
import type {
    GuardarProcedimientoRendicion,
    IncisoRendicionEstudiante,
    ModeloPermitidoRendicion,
    PreguntaRendicionEstudiante,
    ProcedimientoRendicion,
    RespuestaRendicion,
} from '../types';
import { infoTipoPregunta } from '../tipos-pregunta';
import FormulaRenderizada from '@/features/preguntas/components/FormulaRenderizada';
import RecursosRendicion from './RecursosRendicion';

interface BorradorModeloProcedimiento {
    formulaIds: number[];
    valores: Record<string, string>;
    resultadoFinal: string;
}

interface BorradorProcedimiento extends BorradorModeloProcedimiento {
    modeloId: number | '';
    borradoresPorModelo?: Record<number, BorradorModeloProcedimiento>;
}

interface EstadoGuardadoLocal {
    guardando: boolean;
    pendientes: number;
    guardado?: boolean;
    error?: string;
}

function claveOperacionRendicion(
    examenId: number,
    preguntaId: number,
    letra: string,
): string {
    return `${examenId}:${preguntaId}:${letra}`;
}

function etiquetaVariable(clave: string): string {
    const nombre = clave
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .replace(/[_-]+/g, ' ')
        .trim();
    return nombre
        ? nombre.charAt(0).toLocaleUpperCase('es') + nombre.slice(1)
        : clave;
}

function coincidenValores(
    primero: Record<string, unknown>,
    segundo: Record<string, unknown>,
): boolean {
    const ordenar = (valor: unknown): unknown => {
        if (Array.isArray(valor)) return valor.map(ordenar);
        if (typeof valor !== 'object' || valor === null) return valor;
        return Object.fromEntries(
            Object.entries(valor)
                .sort(([claveA], [claveB]) => claveA.localeCompare(claveB))
                .map(([clave, contenido]) => [clave, ordenar(contenido)]),
        );
    };
    return (
        JSON.stringify(ordenar(primero)) === JSON.stringify(ordenar(segundo))
    );
}

function EstadoCarga() {
    return (
        <main
            aria-busy="true"
            aria-label="Cargando rendición"
            className="@container min-w-0 space-y-4 p-3 sm:p-6"
        >
            <div className="h-20 animate-pulse rounded-xl bg-muted" />
            <div className="grid min-w-0 gap-4 @min-[860px]:grid-cols-[minmax(0,1fr)_18rem]">
                <div className="h-80 animate-pulse rounded-xl bg-muted" />
                <div className="h-64 animate-pulse rounded-xl bg-muted" />
            </div>
        </main>
    );
}

function EstadoError({
    error,
    recargar,
}: {
    error: string;
    recargar: () => Promise<void>;
}) {
    return (
        <main className="p-4 sm:p-6">
            <Card className="mx-auto max-w-2xl p-6 text-center">
                <div
                    className="mx-auto flex size-11 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300"
                    aria-hidden="true"
                >
                    <ShieldCheck className="size-5" />
                </div>
                <h1 className="mt-4 text-base font-semibold text-foreground">
                    No se pudo cargar la rendición
                </h1>
                <p role="alert" className="mt-2 text-sm text-muted-foreground">
                    {error}
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                    <Button
                        type="button"
                        onClick={() => void recargar()}
                        className="bg-primary text-white hover:bg-primary/90"
                    >
                        Reintentar
                    </Button>
                    <Link
                        href={ROUTES.estudiante.evaluaciones}
                        className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:bg-muted"
                    >
                        Volver a mis evaluaciones
                    </Link>
                </div>
            </Card>
        </main>
    );
}

function EstadoVacio() {
    return (
        <main className="p-4 sm:p-6">
            <Card className="mx-auto max-w-2xl p-6 text-center">
                <h1 className="text-base font-semibold text-foreground">
                    No hay preguntas disponibles
                </h1>
                <p className="mt-2 text-sm text-muted-foreground">
                    No se encontraron preguntas asignadas a esta rendición.
                </p>
                <Link
                    href={ROUTES.estudiante.evaluaciones}
                    className="mt-5 inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-sm font-medium text-foreground hover:bg-muted"
                >
                    Volver a mis evaluaciones
                </Link>
            </Card>
        </main>
    );
}

type EstadoGuardado = 'guardado' | 'guardando' | 'sin_guardar';

function IndicadorGuardado({ estado }: { estado: EstadoGuardado }) {
    // «Guardando…» solo se muestra si el guardado tarda más de ~1 s.
    // Así, al escribir una respuesta larga el texto no cambia en cada letra.
    const [mostrarGuardando, setMostrarGuardando] = useState(false);

    useEffect(() => {
        if (estado !== 'guardando') return;

        const temporizador = setTimeout(() => setMostrarGuardando(true), 1000);

        return () => {
            clearTimeout(temporizador);
            setMostrarGuardando(false);
        };
    }, [estado]);

    // Mientras el guardado es rápido se sigue mostrando «guardadas».
    const estadoVisible: EstadoGuardado =
        estado === 'guardando' && !mostrarGuardando ? 'guardado' : estado;

    const texto =
        estadoVisible === 'guardando'
            ? 'Guardando respuestas…'
            : estadoVisible === 'sin_guardar'
              ? 'Hay respuestas sin guardar. Usa «Reintentar guardado».'
              : 'Todas tus respuestas están guardadas.';
    const color =
        estadoVisible === 'sin_guardar'
            ? 'text-red-700 dark:text-red-400'
            : estadoVisible === 'guardando'
              ? 'text-muted-foreground'
              : 'text-emerald-700 dark:text-emerald-400';

    return (
        <p
            role="status"
            aria-live="polite"
            className={`min-h-4 text-xs ${color}`}
        >
            {texto}
        </p>
    );
}

// Normaliza un texto para compararlo (sin tildes, mayúsculas ni signos finales).
function normalizarTexto(texto: string): string {
    return texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .replace(/[\s.:;,?!¿¡]+$/g, '')
        .trim();
}

// true si el inciso solo repite lo que ya dice el enunciado de la pregunta.
function repiteEnunciado(enunciado: string, inciso: string | null): boolean {
    if (!inciso) return false;
    return normalizarTexto(enunciado) === normalizarTexto(inciso);
}

function CabeceraRendicion({
    preguntaActual,
    indiceActual,
    total,
    respondidas,
    estadoGuardado,
}: {
    preguntaActual: PreguntaRendicionEstudiante;
    indiceActual: number;
    total: number;
    respondidas: number;
    estadoGuardado: EstadoGuardado;
}) {
    const progreso = total === 0 ? 0 : Math.round((respondidas / total) * 100);

    return (
        <header className="flex min-w-0 flex-col gap-3 border-b border-border bg-card px-3 py-3 sm:px-6 @min-[640px]:flex-row @min-[640px]:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
                <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-dark text-white"
                >
                    <ShieldCheck className="size-5" />
                </span>
                <div className="min-w-0">
                    <p className="break-words text-sm font-semibold text-foreground">
                        Evaluación en curso
                    </p>
                    <p className="text-xs text-muted-foreground">
                        Pregunta {indiceActual + 1} de {total}
                    </p>
                    <IndicadorGuardado estado={estadoGuardado} />
                </div>
                <Badge tono="blue" className="hidden sm:inline-flex">
                    <span
                        aria-hidden="true"
                        className="mr-1.5 size-1.5 rounded-full bg-current"
                    />
                    Rendición activa
                </Badge>
            </div>
            <div className="w-full @min-[640px]:max-w-xs">
                <div className="mb-1.5 flex justify-between text-xs text-muted-foreground">
                    <span>Progreso</span>
                    <span>{progreso}%</span>
                </div>
                <div
                    role="progressbar"
                    aria-label="Progreso de preguntas respondidas"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progreso}
                    className="h-2 overflow-hidden rounded-full bg-muted"
                >
                    <div
                        className="h-full rounded-full bg-primary transition-[width]"
                        style={{ width: `${progreso}%` }}
                    />
                </div>
            </div>
            <span className="sr-only">
                Pregunta {preguntaActual.orden} seleccionada.
            </span>
        </header>
    );
}

function ControlRespuestaInciso({
    preguntaId,
    inciso,
    respuesta,
    guardando,
    guardada,
    error,
    cambiarRespuesta,
    reintentar,
}: {
    preguntaId: number;
    inciso: IncisoRendicionEstudiante;
    respuesta?: RespuestaRendicion;
    guardando: boolean;
    guardada: boolean;
    error?: string;
    cambiarRespuesta: (
        preguntaId: number,
        letra: string,
        respuesta: RespuestaRendicion,
    ) => void;
    reintentar: () => void;
}) {
    const tipo = inciso.tipo_respuesta;
    const opcionesSeleccionadas =
        respuesta && 'opciones' in respuesta ? respuesta.opciones : [];
    const textoRespuesta =
        respuesta && 'respuesta_texto' in respuesta
            ? respuesta.respuesta_texto
            : '';
    const esSeleccionMultiple = tipo === 'opcion_multiple';
    const esSeleccionUnica =
        tipo === 'opcion_unica' || tipo === 'verdadero_falso';

    const cambiarOpciones = (nroOpcion: number, seleccionada: boolean) => {
        const siguientes = new Set(opcionesSeleccionadas);
        if (seleccionada) {
            siguientes.add(nroOpcion);
        } else {
            siguientes.delete(nroOpcion);
        }
        cambiarRespuesta(preguntaId, inciso.letra, {
            opciones: inciso.opciones
                .filter((opcion) => siguientes.has(opcion.nro_opcion))
                .map((opcion) => opcion.nro_opcion),
        });
    };

    return (
        <div className="space-y-3">
            {esSeleccionUnica || esSeleccionMultiple ? (
                inciso.opciones.length > 0 ? (
                    <fieldset className="space-y-2">
                        <legend className="mb-2 text-xs font-medium text-muted-foreground">
                            {esSeleccionMultiple
                                ? 'Selecciona una o más opciones'
                                : 'Selecciona una opción'}
                        </legend>
                        {inciso.opciones.map((opcion, indiceOpcion) => {
                            const id = `respuesta-${preguntaId}-${inciso.letra}-${opcion.nro_opcion}`;

                            return (
                                <label
                                    key={opcion.nro_opcion}
                                    htmlFor={id}
                                    className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-card px-3 py-3 text-sm text-foreground transition-colors hover:border-blue-300 hover:bg-blue-50/40 has-[:checked]:border-blue-400 has-[:checked]:bg-blue-50 dark:hover:border-blue-700 dark:hover:bg-blue-950/30 dark:has-[:checked]:border-blue-500 dark:has-[:checked]:bg-blue-950/60"
                                >
                                    <span
                                        aria-hidden="true"
                                        className="flex size-6 shrink-0 items-center justify-center rounded-full border border-input text-xs font-semibold text-muted-foreground"
                                    >
                                        {String.fromCharCode(65 + indiceOpcion)}
                                    </span>
                                    <input
                                        id={id}
                                        type={
                                            esSeleccionMultiple
                                                ? 'checkbox'
                                                : 'radio'
                                        }
                                        name={`respuesta-${preguntaId}-${inciso.letra}`}
                                        value={opcion.nro_opcion}
                                        checked={opcionesSeleccionadas.includes(
                                            opcion.nro_opcion,
                                        )}
                                        onChange={(evento) =>
                                            cambiarOpciones(
                                                opcion.nro_opcion,
                                                evento.target.checked,
                                            )
                                        }
                                        className="mt-1 size-4 shrink-0 accent-primary"
                                    />
                                    <span>{opcion.texto_opcion}</span>
                                </label>
                            );
                        })}
                    </fieldset>
                ) : (
                    <p className="text-sm text-amber-700 dark:text-amber-300" role="status">
                        Este inciso no tiene opciones disponibles.
                    </p>
                )
            ) : tipo === 'desarrollo' ? (
                <label className="block space-y-2">
                    <span className="text-xs font-medium text-muted-foreground">
                        Escribe tu respuesta
                    </span>
                    <textarea
                        aria-label={`Respuesta del inciso ${inciso.letra}`}
                        value={textoRespuesta}
                        onChange={(evento) =>
                            cambiarRespuesta(preguntaId, inciso.letra, {
                                respuesta_texto: evento.target.value,
                            })
                        }
                        rows={5}
                        className="w-full min-w-0 resize-y rounded-lg border border-border bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                    />
                </label>
            ) : tipo === 'numerica' ? (
                <label className="block max-w-sm space-y-2">
                    <span className="text-xs font-medium text-muted-foreground">
                        Ingresa tu respuesta numérica
                    </span>
                    <input
                        aria-label={`Respuesta numérica del inciso ${inciso.letra}`}
                        type="number"
                        inputMode="decimal"
                        step="any"
                        value={textoRespuesta}
                        onChange={(evento) =>
                            cambiarRespuesta(preguntaId, inciso.letra, {
                                respuesta_texto: evento.target.value,
                            })
                        }
                        className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                    />
                </label>
            ) : (
                <p className="text-sm text-amber-700 dark:text-amber-300" role="status">
                    Este tipo de respuesta no está disponible.
                </p>
            )}

            {guardando ? (
                <p role="status" className="text-xs text-muted-foreground">
                    Guardando respuesta…
                </p>
            ) : error ? (
                <div className="flex flex-wrap items-center gap-3">
                    <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                        No se pudo guardar la respuesta: {error}
                    </p>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={reintentar}
                        className="min-h-8 border-red-200 dark:border-red-800 px-2.5 text-xs text-red-700 dark:text-red-300 hover:bg-red-50"
                    >
                        Reintentar guardado
                    </Button>
                </div>
            ) : guardada ? (
                <p role="status" className="text-xs text-emerald-700 dark:text-emerald-300">
                    Respuesta guardada.
                </p>
            ) : null}
        </div>
    );
}

function ControlProcedimientoInciso({
    preguntaId,
    inciso,
    modelos,
    procedimiento,
    borrador,
    actualizaBorrador,
    guardar,
    guardando,
    guardadoLocal,
    error,
}: {
    preguntaId: number;
    inciso: IncisoRendicionEstudiante;
    modelos: ModeloPermitidoRendicion[];
    procedimiento?: ProcedimientoRendicion;
    borrador?: BorradorProcedimiento;
    actualizaBorrador: (borrador: BorradorProcedimiento) => void;
    guardar: (procedimiento: GuardarProcedimientoRendicion) => Promise<unknown>;
    guardando: boolean;
    guardadoLocal: boolean;
    error?: string;
}) {
    const modeloSeleccionadoId =
        borrador?.modeloId ?? procedimiento?.modelo_id ?? '';
    const modeloSeleccionado = modelos.find(
        (modelo) => modelo.modelo_id === modeloSeleccionadoId,
    );
    const borradorDelModelo =
        typeof modeloSeleccionadoId === 'number'
            ? borrador?.borradoresPorModelo?.[modeloSeleccionadoId]
            : undefined;
    const procedimientoDelModelo =
        procedimiento?.modelo_id === modeloSeleccionadoId
            ? procedimiento
            : undefined;
    const formulaIds =
        borradorDelModelo?.formulaIds ??
        (borrador?.modeloId === modeloSeleccionadoId
            ? borrador.formulaIds
            : undefined) ??
        procedimientoDelModelo?.formula_ids ??
        [];
    const resultadoFinal =
        borradorDelModelo?.resultadoFinal ??
        (borrador?.modeloId === modeloSeleccionadoId
            ? borrador.resultadoFinal
            : undefined) ??
        procedimientoDelModelo?.resultado_final ??
        '';
    const clavesConfiguracion = modeloSeleccionado
        ? Object.keys(modeloSeleccionado.variables)
        : [];
    const valoresEntrada =
        borradorDelModelo?.valores ??
        (borrador?.modeloId === modeloSeleccionadoId
            ? borrador.valores
            : undefined) ??
        Object.fromEntries(
            clavesConfiguracion.map((clave) => {
                const valor = procedimientoDelModelo?.valores[clave];
                return [
                    clave,
                    valor === null || valor === undefined ? '' : String(valor),
                ];
            }),
        );
    const valoresCompletos =
        Object.keys(valoresEntrada).length === clavesConfiguracion.length &&
        clavesConfiguracion.every((clave) => {
            const valor = valoresEntrada[clave]?.trim();
            return (
                valor !== undefined &&
                valor !== '' &&
                Number.isFinite(Number(valor))
            );
        });
    const valores = valoresCompletos
        ? Object.fromEntries(
              clavesConfiguracion.map((clave) => [
                  clave,
                  Number(valoresEntrada[clave]),
              ]),
          )
        : null;
    const procedimientoGuardado =
        borrador === undefined ||
        (procedimientoDelModelo !== undefined &&
            formulaIds.length === procedimientoDelModelo.formula_ids.length &&
            formulaIds.every((id) =>
                procedimientoDelModelo.formula_ids.includes(id),
            ) &&
            valores !== null &&
            coincidenValores(valores, procedimientoDelModelo.valores) &&
            resultadoFinal === (procedimientoDelModelo.resultado_final ?? ''));
    const puedeGuardar =
        modeloSeleccionado !== undefined &&
        formulaIds.length > 0 &&
        valoresCompletos &&
        !guardando;

    const guardarProcedimientoActual = () => {
        if (!puedeGuardar || !modeloSeleccionado || !valores) return;
        const payload: GuardarProcedimientoRendicion = {
            modelo_id: modeloSeleccionado.modelo_id,
            formula_ids: formulaIds,
            valores,
            ...(resultadoFinal !== ''
                ? { resultado_final: resultadoFinal }
                : {}),
        };
        void guardar(payload);
    };

    const actualizarBorradorDelModelo = (
        siguiente: BorradorModeloProcedimiento,
    ) => {
        actualizaBorrador({
            modeloId: modeloSeleccionado?.modelo_id ?? '',
            ...siguiente,
            borradoresPorModelo: {
                ...borrador?.borradoresPorModelo,
                ...(modeloSeleccionado
                    ? { [modeloSeleccionado.modelo_id]: siguiente }
                    : {}),
            },
        });
    };

    // Sin modelos permitidos no hay nada que mostrar: se omite el aviso.
    if (modelos.length === 0 && !procedimiento) {
        return null;
    }

    if (!modeloSeleccionado && procedimiento) {
        return (
            <section
                aria-label={`Procedimiento guardado del inciso ${inciso.letra}`}
                className="space-y-2 rounded-lg border border-border bg-background p-4"
            >
                <h3 className="text-sm font-semibold text-foreground">
                    Procedimiento guardado
                </h3>
                <p className="text-sm text-muted-foreground">
                    El modelo {procedimiento.modelo_id} ya no está disponible
                    para selección.
                </p>
                <p className="text-xs text-muted-foreground">
                    Fórmulas guardadas:{' '}
                    {procedimiento.formula_ids.join(', ') || 'ninguna'}
                </p>
                <p className="text-xs text-muted-foreground">
                    Resultado final:{' '}
                    {procedimiento.resultado_final ?? 'No registrado'}
                </p>
                <div>
                    <p className="text-xs font-medium text-muted-foreground">
                        Valores históricos
                    </p>
                    <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words rounded-md border border-border bg-card p-3 text-xs text-foreground">
                        {JSON.stringify(procedimiento.valores, null, 2)}
                    </pre>
                </div>
            </section>
        );
    }

    return (
        <section
            aria-label={`Procedimiento matemático del inciso ${inciso.letra}`}
            className="space-y-4 rounded-lg border border-border bg-background p-4"
        >
            <h3 className="text-sm font-semibold text-foreground">
                Procedimiento matemático
            </h3>
            <label className="block max-w-xl space-y-1.5">
                <span className="text-xs font-medium text-foreground">
                    Modelo
                </span>
                <select
                    aria-label={`Modelo del inciso ${inciso.letra}`}
                    value={modeloSeleccionadoId}
                    onChange={(evento) => {
                        const modeloId = Number(evento.target.value);
                        const modelo = modelos.find(
                            (item) => item.modelo_id === modeloId,
                        );
                        const borradorPrevio =
                            borrador?.borradoresPorModelo?.[modeloId];
                        const procedimientoPrevio =
                            procedimiento?.modelo_id === modeloId
                                ? procedimiento
                                : undefined;
                        const siguiente = borradorPrevio ?? {
                            formulaIds: procedimientoPrevio?.formula_ids ?? [],
                            valores:
                                procedimientoPrevio !== undefined
                                    ? Object.fromEntries(
                                          Object.keys(
                                              modelo?.variables ?? {},
                                          ).map((clave) => [
                                              clave,
                                              procedimientoPrevio.valores[
                                                  clave
                                              ] === null ||
                                              procedimientoPrevio.valores[
                                                  clave
                                              ] === undefined
                                                  ? ''
                                                  : String(
                                                        procedimientoPrevio
                                                            .valores[clave],
                                                    ),
                                          ]),
                                      )
                                    : Object.fromEntries(
                                          Object.keys(
                                              modelo?.variables ?? {},
                                          ).map((clave) => [clave, '']),
                                      ),
                            resultadoFinal:
                                procedimientoPrevio?.resultado_final ?? '',
                        };
                        actualizaBorrador({
                            modeloId,
                            ...siguiente,
                            borradoresPorModelo: {
                                ...borrador?.borradoresPorModelo,
                                [modeloId]: siguiente,
                            },
                        });
                    }}
                    className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                >
                    <option value="">Selecciona un modelo</option>
                    {modelos.map((modelo) => (
                        <option key={modelo.modelo_id} value={modelo.modelo_id}>
                            {modelo.nombre}
                        </option>
                    ))}
                </select>
            </label>

            {modeloSeleccionado && (
                <>
                    {modeloSeleccionado.descripcion && (
                        <p className="text-sm leading-5 text-muted-foreground">
                            {modeloSeleccionado.descripcion}
                        </p>
                    )}

                    <fieldset className="space-y-2">
                        <legend className="text-xs font-medium text-foreground">
                            Fórmulas permitidas
                        </legend>
                        {modeloSeleccionado.formulas_permitidas.length > 0 ? (
                            modeloSeleccionado.formulas_permitidas.map(
                                (formula) => (
                                    <label
                                        key={formula.formula_id}
                                        className="flex cursor-pointer items-start gap-2 rounded-md border border-border bg-card p-3 text-sm text-foreground"
                                    >
                                        <input
                                            type="checkbox"
                                            aria-label={`Seleccionar fórmula ${formula.formula_id}`}
                                            checked={formulaIds.includes(
                                                formula.formula_id,
                                            )}
                                            onChange={(evento) => {
                                                const siguientes = evento.target
                                                    .checked
                                                    ? [
                                                          ...formulaIds,
                                                          formula.formula_id,
                                                      ]
                                                    : formulaIds.filter(
                                                          (id) =>
                                                              id !==
                                                              formula.formula_id,
                                                      );
                                                actualizarBorradorDelModelo({
                                                    formulaIds: siguientes,
                                                    valores: valoresEntrada,
                                                    resultadoFinal,
                                                });
                                            }}
                                            className="mt-1 size-4 shrink-0 accent-primary"
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="mb-1 block text-xs text-muted-foreground">
                                                Fórmula {formula.formula_id}
                                            </span>
                                            <span className="sr-only">
                                                {formula.expresion}
                                            </span>
                                            <FormulaRenderizada
                                                latex={formula.expresion}
                                            />
                                        </span>
                                    </label>
                                ),
                            )
                        ) : (
                            <p className="text-sm text-muted-foreground" role="status">
                                Este modelo no tiene fórmulas permitidas.
                            </p>
                        )}
                    </fieldset>

                    <fieldset className="space-y-3">
                        <legend className="text-xs font-medium text-foreground">
                            Valores de las variables
                        </legend>
                        {clavesConfiguracion.length > 0 ? (
                            clavesConfiguracion.map((clave) => {
                                const valor = valoresEntrada[clave] ?? '';
                                const numeroValido =
                                    valor.trim() !== '' &&
                                    Number.isFinite(Number(valor));
                                const nombreVariable = etiquetaVariable(clave);
                                return (
                                    <label
                                        key={clave}
                                        className="block max-w-xl space-y-1.5"
                                    >
                                        <span className="text-xs font-medium text-foreground">
                                            {nombreVariable}
                                        </span>
                                        <input
                                            aria-label={`Valor de ${nombreVariable} (inciso ${inciso.letra})`}
                                            type="number"
                                            step="any"
                                            inputMode="decimal"
                                            required
                                            aria-invalid={!numeroValido}
                                            value={valor}
                                            onChange={(evento) =>
                                                actualizarBorradorDelModelo({
                                                    formulaIds,
                                                    valores: {
                                                        ...valoresEntrada,
                                                        [clave]:
                                                            evento.target.value,
                                                    },
                                                    resultadoFinal,
                                                })
                                            }
                                            className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                                        />
                                        {!numeroValido && (
                                            <span className="block text-xs text-red-700 dark:text-red-300">
                                                Introduce un valor numérico
                                                válido para {nombreVariable}.
                                            </span>
                                        )}
                                    </label>
                                );
                            })
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                Este modelo no requiere valores de variables.
                            </p>
                        )}
                    </fieldset>

                    <label className="block max-w-sm space-y-1.5">
                        <span className="text-xs font-medium text-foreground">
                            Resultado final (opcional)
                        </span>
                        <input
                            aria-label={`Resultado final del inciso ${inciso.letra}`}
                            type="text"
                            value={resultadoFinal}
                            onChange={(evento) =>
                                actualizarBorradorDelModelo({
                                    formulaIds,
                                    valores: valoresEntrada,
                                    resultadoFinal: evento.target.value,
                                })
                            }
                            className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                        />
                    </label>
                </>
            )}

            <div className="flex flex-wrap items-center gap-3">
                <Button
                    type="button"
                    disabled={!puedeGuardar}
                    onClick={guardarProcedimientoActual}
                    className="min-h-9 bg-primary text-white hover:bg-primary/90"
                >
                    {guardando
                        ? 'Guardando procedimiento…'
                        : 'Guardar procedimiento'}
                </Button>
                {guardando ? (
                    <p role="status" className="text-xs text-muted-foreground">
                        Guardando procedimiento…
                    </p>
                ) : error ? (
                    <div className="flex flex-wrap items-center gap-3">
                        <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                            No se pudo guardar el procedimiento: {error}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={guardarProcedimientoActual}
                            disabled={!puedeGuardar}
                            className="min-h-8 border-red-200 dark:border-red-800 px-2.5 text-xs text-red-700 dark:text-red-300 hover:bg-red-50"
                        >
                            Reintentar procedimiento
                        </Button>
                    </div>
                ) : guardadoLocal ||
                  (procedimientoGuardado &&
                      procedimientoDelModelo !== undefined) ? (
                    <p role="status" className="text-xs text-emerald-700 dark:text-emerald-300">
                        Procedimiento guardado.
                    </p>
                ) : null}
            </div>
        </section>
    );
}

function PreguntaActiva({
    examenId,
    pregunta,
    indice,
    total,
    respuestasLocales,
    respuestasBorrador,
    procedimientosLocales,
    borradoresProcedimientos,
    estadosRespuestaLocal,
    estadosProcedimientoLocal,
    cambiarRespuesta,
    actualizarProcedimientoBorrador,
    guardarProcedimiento,
}: {
    examenId: number;
    pregunta: PreguntaRendicionEstudiante;
    indice: number;
    total: number;
    respuestasLocales: Record<string, RespuestaRendicion>;
    respuestasBorrador: Record<string, RespuestaRendicion>;
    procedimientosLocales: Record<string, ProcedimientoRendicion>;
    borradoresProcedimientos: Record<string, BorradorProcedimiento>;
    estadosRespuestaLocal: Record<string, EstadoGuardadoLocal>;
    estadosProcedimientoLocal: Record<string, EstadoGuardadoLocal>;
    cambiarRespuesta: (
        preguntaId: number,
        letra: string,
        respuesta: RespuestaRendicion,
    ) => void;
    actualizarProcedimientoBorrador: (
        clave: string,
        borrador: BorradorProcedimiento,
    ) => void;
    guardarProcedimiento: (
        preguntaId: number,
        letra: string,
        procedimiento: GuardarProcedimientoRendicion,
    ) => Promise<unknown>;
}) {
    const tipo = infoTipoPregunta(pregunta.tipo_respuesta);

    return (
        <Card className="min-w-0 p-4 sm:p-6 @min-[860px]:min-h-[24rem]">
            <div className="flex flex-wrap items-center gap-2">
                <Badge tono="blue">
                    Pregunta {indice + 1} de {total}
                </Badge>
                <Badge tono={tipo.tono}>{tipo.label}</Badge>
            </div>
            <h1 className="mt-4 break-words whitespace-pre-wrap text-base sm:text-lg font-semibold leading-7 text-foreground">
                {pregunta.enunciado}
            </h1>
            <RecursosRendicion
                examenId={examenId}
                preguntaId={pregunta.pregunta_id}
            />
            {pregunta.incisos.length > 0 && (
                <div className="mt-5 space-y-4">
                    {pregunta.incisos.map((inciso) => {
                        const clave = claveIncisoRendicion(
                            pregunta.pregunta_id,
                            inciso.letra,
                        );
                        const respuestaActual =
                            respuestasBorrador[clave] ??
                            respuestasLocales[clave];
                        const claveOperacion = claveOperacionRendicion(
                            examenId,
                            pregunta.pregunta_id,
                            inciso.letra,
                        );
                        const estadoRespuesta =
                            estadosRespuestaLocal[claveOperacion];
                        const estadoProcedimiento =
                            estadosProcedimientoLocal[claveOperacion];

                        return (
                            <section
                                key={inciso.letra}
                                aria-label={`Inciso ${inciso.letra}`}
                                className="space-y-3"
                            >
                                {pregunta.incisos.length > 1 && (
                                    <h2 className="text-sm font-medium text-foreground">
                                        Inciso {inciso.letra}
                                    </h2>
                                )}
                                {inciso.enunciado_inciso &&
                                    !repiteEnunciado(
                                        pregunta.enunciado,
                                        inciso.enunciado_inciso,
                                    ) && (
                                    <p className="break-words whitespace-pre-wrap text-sm leading-6 text-foreground">
                                        {inciso.enunciado_inciso}
                                    </p>
                                )}
                                <ControlRespuestaInciso
                                    preguntaId={pregunta.pregunta_id}
                                    inciso={inciso}
                                    respuesta={respuestaActual}
                                    guardando={
                                        estadoRespuesta?.guardando ?? false
                                    }
                                    guardada={
                                        respuestasLocales[clave] !== undefined
                                    }
                                    error={estadoRespuesta?.error}
                                    cambiarRespuesta={cambiarRespuesta}
                                    reintentar={() =>
                                        respuestaActual !== undefined &&
                                        cambiarRespuesta(
                                            pregunta.pregunta_id,
                                            inciso.letra,
                                            respuestaActual,
                                        )
                                    }
                                />
                                <ControlProcedimientoInciso
                                    preguntaId={pregunta.pregunta_id}
                                    inciso={inciso}
                                    modelos={inciso.modelos_permitidos ?? []}
                                    procedimiento={procedimientosLocales[clave]}
                                    borrador={
                                        borradoresProcedimientos[
                                            `${examenId}:${clave}`
                                        ]
                                    }
                                    actualizaBorrador={(borrador) =>
                                        actualizarProcedimientoBorrador(
                                            `${examenId}:${clave}`,
                                            borrador,
                                        )
                                    }
                                    guardar={(procedimiento) =>
                                        guardarProcedimiento(
                                            pregunta.pregunta_id,
                                            inciso.letra,
                                            procedimiento,
                                        )
                                    }
                                    guardando={
                                        estadoProcedimiento?.guardando ?? false
                                    }
                                    guardadoLocal={
                                        estadoProcedimiento?.guardado ?? false
                                    }
                                    error={estadoProcedimiento?.error}
                                />
                            </section>
                        );
                    })}
                </div>
            )}
        </Card>
    );
}

function NavegadorPreguntas({
    preguntas,
    indiceActual,
    seleccionar,
}: {
    preguntas: PreguntaRendicionEstudiante[];
    indiceActual: number;
    seleccionar: (indice: number) => void;
}) {
    const respondidas = preguntas.filter(
        (pregunta) => pregunta.estado_respuesta === 'respondida',
    ).length;
    const pendientes = preguntas.length - respondidas;

    return (
        <Card className="overflow-hidden">
            <section aria-labelledby="navegador-titulo" className="p-4">
                <h2
                    id="navegador-titulo"
                    className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase"
                >
                    Navegador
                </h2>
                <nav
                    aria-label="Navegación de preguntas"
                    className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-2"
                >
                    {preguntas.map((pregunta, indice) => {
                        const actual = indice === indiceActual;
                        const respondida =
                            pregunta.estado_respuesta === 'respondida';

                        return (
                            <button
                                key={pregunta.pregunta_id}
                                type="button"
                                aria-label={`Pregunta ${indice + 1}, ${respondida ? 'respondida' : 'pendiente'}${actual ? ', actual' : ''}`}
                                aria-current={actual ? 'step' : undefined}
                                onClick={() => seleccionar(indice)}
                                className={[
                                    'flex min-h-11 min-w-0 items-center justify-center rounded-lg border text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                                    actual
                                        ? 'border-blue-600 bg-primary text-white ring-2 ring-blue-200 dark:text-primary-foreground dark:ring-blue-800'
                                        : respondida
                                          ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-100 hover:bg-emerald-100 dark:hover:bg-emerald-900/50'
                                          : 'border-border bg-background text-foreground hover:bg-muted',
                                ].join(' ')}
                            >
                                {indice + 1}
                            </button>
                        );
                    })}
                </nav>
                <ul className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    <li className="inline-flex items-center gap-1">
                        <span className="size-2 rounded-full bg-primary" />
                        Actual
                    </li>
                    <li className="inline-flex items-center gap-1">
                        <span className="size-2 rounded-full bg-emerald-600" />
                        Respondida
                    </li>
                    <li className="inline-flex items-center gap-1">
                        <span className="size-2 rounded-full bg-slate-300" />
                        Pendiente
                    </li>
                </ul>
            </section>
            <section
                aria-label="Resumen de respuestas"
                className="space-y-2 border-t border-border px-4 py-3 text-xs"
            >
                <p className="flex justify-between text-muted-foreground">
                    Respondidas
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                        {respondidas}/{preguntas.length}
                    </span>
                </p>
                <p className="flex justify-between text-muted-foreground">
                    Pendientes
                    <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {pendientes}
                    </span>
                </p>
            </section>
        </Card>
    );
}

function DialogoFinalizacion({
    finalizando,
    error,
    sinResponder,
    irAPregunta,
    onCancelar,
    onConfirmar,
}: {
    finalizando: boolean;
    error: string;
    // Números (1, 2, 3…) de las preguntas que aún no tienen respuesta.
    sinResponder: number[];
    // Cierra el diálogo y lleva al estudiante a esa pregunta (número 1-based).
    irAPregunta: (numero: number) => void;
    onCancelar: () => void;
    onConfirmar: () => void;
}) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="finalizar-evaluacion-titulo"
                aria-describedby="finalizar-evaluacion-descripcion"
                className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-card p-4 shadow-xl sm:p-5"
            >
                <div className="flex items-start gap-3">
                    <span
                        aria-hidden="true"
                        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300"
                    >
                        <CheckCircle2 className="size-5" />
                    </span>
                    <div>
                        <h2
                            id="finalizar-evaluacion-titulo"
                            className="text-base font-semibold text-foreground"
                        >
                            ¿Finalizar evaluación?
                        </h2>
                        <p
                            id="finalizar-evaluacion-descripcion"
                            className="mt-2 text-sm text-muted-foreground"
                        >
                            Se guardarán tus respuestas pendientes y ya no
                            podrás modificarlas. ¿Deseas continuar?
                        </p>
                    </div>
                </div>

                {/* Aviso: preguntas sin responder (o confirmación de que no falta ninguna). */}
                {sinResponder.length > 0 ? (
                    <Alerta
                        tono="aviso"
                        titulo={
                            sinResponder.length === 1
                                ? 'Te falta responder 1 pregunta'
                                : `Te faltan ${sinResponder.length} preguntas por responder`
                        }
                        className="mt-4"
                    >
                        <p>
                            Si entregas ahora, quedarán sin respuesta y no
                            podrás completarlas después.
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                            {sinResponder.map((numero) => (
                                <button
                                    key={numero}
                                    type="button"
                                    onClick={() => irAPregunta(numero)}
                                    disabled={finalizando}
                                    className="rounded-md border border-amber-300 dark:border-amber-800 bg-card px-2 py-1 text-xs font-medium text-amber-900 dark:text-amber-100 hover:bg-amber-100 disabled:opacity-50"
                                >
                                    Ir a la pregunta {numero}
                                </button>
                            ))}
                        </div>
                    </Alerta>
                ) : (
                    <p className="mt-4 text-sm text-emerald-700 dark:text-emerald-300">
                        Respondiste todas las preguntas.
                    </p>
                )}

                {error && (
                    <p
                        role="alert"
                        className="mt-4 rounded-lg bg-red-50 dark:bg-red-950/40 px-3 py-2 text-sm text-red-700 dark:text-red-300"
                    >
                        {error}
                    </p>
                )}

                <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onCancelar}
                        disabled={finalizando}
                    >
                        Cancelar
                    </Button>
                    <Button
                        type="button"
                        onClick={onConfirmar}
                        disabled={finalizando}
                        className="bg-emerald-700 text-white hover:bg-emerald-800"
                    >
                        {finalizando
                            ? 'Finalizando…'
                            : error
                              ? 'Reintentar'
                              : 'Sí, finalizar'}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default function RendicionEvaluacion({
    examenId,
}: {
    examenId: number;
}) {
    const {
        preguntas,
        cargando,
        error,
        recargar,
        respuestasLocales,
        procedimientosLocales,
        guardarRespuesta,
        guardarProcedimiento,
        esperarGuardadosPendientes,
    } = usePreguntasRendicion(examenId);
    const router = useRouter();
    // Avisos flotantes (los mismos que usa el docente).
    const toast = useToast();
    const [indiceActual, setIndiceActual] = useState(0);
    const [respuestasBorrador, setRespuestasBorrador] = useState<
        Record<string, RespuestaRendicion>
    >({});
    const [borradoresProcedimientos, setBorradoresProcedimientos] = useState<
        Record<string, BorradorProcedimiento>
    >({});
    const [estadosRespuestaLocal, setEstadosRespuestaLocal] = useState<
        Record<string, EstadoGuardadoLocal>
    >({});
    const [estadosProcedimientoLocal, setEstadosProcedimientoLocal] = useState<
        Record<string, EstadoGuardadoLocal>
    >({});
    const montado = useRef(false);
    const [confirmandoFinalizacion, setConfirmandoFinalizacion] =
        useState(false);
    const [finalizando, setFinalizando] = useState(false);
    const [errorFinalizacion, setErrorFinalizacion] = useState('');

    const prefijoOperacion = `${examenId}:`;
    const estadosLocales = [
        ...Object.entries(estadosRespuestaLocal),
        ...Object.entries(estadosProcedimientoLocal),
    ].filter(([clave]) => clave.startsWith(prefijoOperacion));
    const estadoGuardado: EstadoGuardado = estadosLocales.some(
        ([, estado]) => estado.error,
    )
        ? 'sin_guardar'
        : estadosLocales.some(([, estado]) => estado.guardando)
          ? 'guardando'
          : 'guardado';

    // Avisa antes de cerrar o recargar la pestaña si algo aún no se guardó.
    useEffect(() => {
        montado.current = true;
        return () => {
            montado.current = false;
        };
    }, []);

    useEffect(() => {
        if (estadoGuardado === 'guardado') return;

        const avisar = (evento: BeforeUnloadEvent) => {
            evento.preventDefault();
            evento.returnValue = '';
        };
        window.addEventListener('beforeunload', avisar);
        return () => window.removeEventListener('beforeunload', avisar);
    }, [estadoGuardado]);

    if (cargando) return <EstadoCarga />;
    if (error) {
        return (
            <EstadoError error={error} recargar={recargar} />
        );
    }
    if (preguntas.length === 0) return <EstadoVacio />;

    // Aviso flotante cuando una respuesta no llegó al servidor.
    // El proveedor evita mostrar el mismo aviso repetido.
    const avisarErrorGuardado = () =>
        toast.error(
            'No se pudo guardar tu respuesta',
            'Revisa tu conexión y usa «Reintentar guardado» antes de entregar.',
        );

    // Números de las preguntas que todavía no están respondidas.
    const preguntasSinResponder = preguntas
        .map((pregunta, indice) => ({ pregunta, numero: indice + 1 }))
        .filter(
            ({ pregunta }) => pregunta.estado_respuesta !== 'respondida',
        )
        .map(({ numero }) => numero);

    const cambiarRespuesta = (
        preguntaId: number,
        letra: string,
        respuesta: RespuestaRendicion,
    ) => {
        const clave = claveIncisoRendicion(preguntaId, letra);
        setRespuestasBorrador((actuales) => ({
            ...actuales,
            [clave]: respuesta,
        }));
        const claveOperacion = claveOperacionRendicion(
            examenId,
            preguntaId,
            letra,
        );
        setEstadosRespuestaLocal((actuales) => ({
            ...actuales,
            [claveOperacion]: {
                guardando: true,
                pendientes: (actuales[claveOperacion]?.pendientes ?? 0) + 1,
            },
        }));
        void guardarRespuesta(preguntaId, letra, respuesta)
            .then((resultado) => {
                if (resultado === null) avisarErrorGuardado();
                if (!montado.current) return;
                setEstadosRespuestaLocal((actuales) => ({
                    ...actuales,
                    [claveOperacion]: {
                        pendientes: Math.max(
                            0,
                            (actuales[claveOperacion]?.pendientes ?? 1) - 1,
                        ),
                        guardando:
                            (actuales[claveOperacion]?.pendientes ?? 1) > 1,
                        ...(resultado === null
                            ? { error: 'No se pudo guardar la respuesta.' }
                            : {}),
                    },
                }));
            })
            .catch(() => {
                avisarErrorGuardado();
                if (!montado.current) return;
                setEstadosRespuestaLocal((actuales) => ({
                    ...actuales,
                    [claveOperacion]: {
                        pendientes: Math.max(
                            0,
                            (actuales[claveOperacion]?.pendientes ?? 1) - 1,
                        ),
                        guardando:
                            (actuales[claveOperacion]?.pendientes ?? 1) > 1,
                        error: 'No se pudo guardar la respuesta.',
                    },
                }));
            });
    };

    const actualizarProcedimientoBorrador = (
        clave: string,
        borrador: BorradorProcedimiento,
    ) => {
        setBorradoresProcedimientos((actuales) => ({
            ...actuales,
            [clave]: borrador,
        }));
    };

    const guardarProcedimientoDeInciso = async (
        preguntaId: number,
        letra: string,
        procedimiento: GuardarProcedimientoRendicion,
    ) => {
        const claveOperacion = claveOperacionRendicion(
            examenId,
            preguntaId,
            letra,
        );
        setEstadosProcedimientoLocal((actuales) => ({
            ...actuales,
            [claveOperacion]: {
                guardando: true,
                pendientes: (actuales[claveOperacion]?.pendientes ?? 0) + 1,
            },
        }));

        try {
            const resultado = await guardarProcedimiento(
                preguntaId,
                letra,
                procedimiento,
            );
            if (resultado === null) avisarErrorGuardado();
            if (montado.current) {
                setEstadosProcedimientoLocal((actuales) => ({
                    ...actuales,
                    [claveOperacion]: {
                        pendientes: Math.max(
                            0,
                            (actuales[claveOperacion]?.pendientes ?? 1) - 1,
                        ),
                        guardando:
                            (actuales[claveOperacion]?.pendientes ?? 1) > 1,
                        guardado: resultado !== null,
                        ...(resultado === null
                            ? {
                                  error: 'No se pudo guardar el procedimiento.',
                              }
                            : {}),
                    },
                }));
            }
            return resultado;
        } catch {
            avisarErrorGuardado();
            if (montado.current) {
                setEstadosProcedimientoLocal((actuales) => ({
                    ...actuales,
                    [claveOperacion]: {
                        pendientes: Math.max(
                            0,
                            (actuales[claveOperacion]?.pendientes ?? 1) - 1,
                        ),
                        guardando:
                            (actuales[claveOperacion]?.pendientes ?? 1) > 1,
                        guardado: false,
                        error: 'No se pudo guardar el procedimiento.',
                    },
                }));
            }
            return null;
        }
    };

    const abrirConfirmacion = () => {
        setErrorFinalizacion('');
        setConfirmandoFinalizacion(true);
    };

    const cancelarFinalizacion = () => {
        if (finalizando) return;
        setConfirmandoFinalizacion(false);
        setErrorFinalizacion('');
    };

    const confirmarFinalizacion = async () => {
        if (finalizando) return;

        setFinalizando(true);
        setErrorFinalizacion('');

        try {
            const { fallidos } = await esperarGuardadosPendientes();

            if (fallidos.length > 0) {
                setErrorFinalizacion(
                    'Hay respuestas que no se pudieron guardar. Cancela, usa «Reintentar guardado» y vuelve a finalizar.',
                );
                return;
            }

            const entrega =
                await evaluacionesService.finalizarRendicion(examenId);

            // Aviso de entrega: confirma que se envió y qué pasa después.
            toast.exito(
                'Evaluación entregada',
                [
                    preguntasSinResponder.length > 0
                        ? `La entregaste con ${preguntasSinResponder.length} pregunta${preguntasSinResponder.length === 1 ? '' : 's'} sin responder.`
                        : 'Respondiste todas las preguntas.',
                    entrega?.estado === 'corregida'
                        ? 'Se corrigió automáticamente; verás tu nota cuando el docente publique los resultados.'
                        : 'Tu docente la revisará y verás tu nota cuando publique los resultados.',
                ].join(' '),
            );

            // Solo se abandona la rendición cuando el backend confirmó.
            setConfirmandoFinalizacion(false);
            router.replace(ROUTES.estudiante.evaluaciones);
        } catch (errorFinalizar) {
            const mensaje = mensajeDeError(
                errorFinalizar,
                'No se pudo finalizar la evaluación. Inténtalo nuevamente.',
            );

            // El backend marca el bloqueo de seguridad con un código técnico:
            // se traduce a un mensaje que el estudiante entienda.
            setErrorFinalizacion(
                mensaje.includes('HU43_RENDICION_BLOQUEADA')
                    ? 'Tu rendición está bloqueada por seguridad. Pide a tu docente que la desbloquee para poder entregar; tus respuestas guardadas se conservan.'
                    : mensaje,
            );
        } finally {
            setFinalizando(false);
        }
    };

    const indiceSeguro = Math.min(indiceActual, preguntas.length - 1);
    const preguntaActual = preguntas[indiceSeguro];

    return (
        <main className="@container min-h-full min-w-0 bg-background">
            <CabeceraRendicion
                preguntaActual={preguntaActual}
                indiceActual={indiceSeguro}
                total={preguntas.length}
                estadoGuardado={estadoGuardado}
                respondidas={
                    preguntas.filter(
                        (pregunta) =>
                            pregunta.estado_respuesta === 'respondida',
                    ).length
                }
            />
            <div className="mx-auto grid w-full min-w-0 max-w-7xl gap-4 p-3 sm:p-6 @min-[860px]:grid-cols-[minmax(0,1fr)_18rem]">
                <section className="min-w-0">
                    <PreguntaActiva
                        examenId={examenId}
                        pregunta={preguntaActual}
                        indice={indiceSeguro}
                        total={preguntas.length}
                        respuestasLocales={respuestasLocales}
                        respuestasBorrador={respuestasBorrador}
                        procedimientosLocales={procedimientosLocales}
                        borradoresProcedimientos={borradoresProcedimientos}
                        estadosRespuestaLocal={estadosRespuestaLocal}
                        estadosProcedimientoLocal={estadosProcedimientoLocal}
                        cambiarRespuesta={cambiarRespuesta}
                        actualizarProcedimientoBorrador={
                            actualizarProcedimientoBorrador
                        }
                        guardarProcedimiento={guardarProcedimientoDeInciso}
                    />
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            disabled={indiceSeguro === 0}
                            onClick={() =>
                                setIndiceActual((actual) =>
                                    Math.max(0, actual - 1),
                                )
                            }
                            className="min-h-11"
                        >
                            <ArrowLeft aria-hidden="true" />
                            Anterior
                        </Button>
                        <span
                            aria-live="polite"
                            className="text-xs text-muted-foreground"
                        >
                            {indiceSeguro + 1} de {preguntas.length}
                        </span>
                        {indiceSeguro === preguntas.length - 1 ? (
                            // En la última pregunta se ofrece terminar la evaluación.
                            <Button
                                type="button"
                                onClick={abrirConfirmacion}
                                className="min-h-11 bg-brand-dark text-white hover:bg-brand-dark/90"
                            >
                                Finalizar
                                <CheckCircle2 aria-hidden="true" />
                            </Button>
                        ) : (
                            <Button
                                type="button"
                                onClick={() =>
                                    setIndiceActual((actual) =>
                                        Math.min(preguntas.length - 1, actual + 1),
                                    )
                                }
                                className="min-h-11 bg-emerald-700 text-white hover:bg-emerald-800"
                            >
                                Siguiente
                                <ArrowRight aria-hidden="true" />
                            </Button>
                        )}
                    </div>
                </section>

                <aside className="min-w-0 space-y-4">
                    <NavegadorPreguntas
                        preguntas={preguntas}
                        indiceActual={indiceSeguro}
                        seleccionar={setIndiceActual}
                    />
                    <Card className="p-4">
                        <p className="text-sm font-semibold text-foreground">
                            ¿Terminaste?
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                            Revisa tus respuestas antes de finalizar: después no
                            podrás modificarlas.
                        </p>
                        {preguntasSinResponder.length > 0 && (
                            <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
                                Aún tienes {preguntasSinResponder.length}{' '}
                                {preguntasSinResponder.length === 1
                                    ? 'pregunta sin responder'
                                    : 'preguntas sin responder'}
                                .
                            </p>
                        )}
                        <Button
                            type="button"
                            onClick={abrirConfirmacion}
                            className="mt-3 min-h-11 w-full bg-brand-dark text-white hover:bg-brand-dark/90"
                        >
                            <CheckCircle2 aria-hidden="true" />
                            Finalizar evaluación
                        </Button>
                    </Card>
                </aside>
            </div>

            {confirmandoFinalizacion && (
                <DialogoFinalizacion
                    finalizando={finalizando}
                    error={errorFinalizacion}
                    sinResponder={preguntasSinResponder}
                    irAPregunta={(numero) => {
                        // Cierra el diálogo y salta a la pregunta indicada.
                        setConfirmandoFinalizacion(false);
                        setIndiceActual(numero - 1);
                    }}
                    onCancelar={cancelarFinalizacion}
                    onConfirmar={() => void confirmarFinalizacion()}
                />
            )}
        </main>
    );
}


