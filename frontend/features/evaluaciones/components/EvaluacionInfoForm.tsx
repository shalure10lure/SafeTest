'use client';

import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { mensajeDeError } from '../mensaje-error';

import ConfirmDialog from '@/components/ui/ConfirmDialog';
import LinkButton from '@/components/ui/LinkButton';
import { ROUTES } from '@/constants/routes';
import { useParalelos } from '@/features/paralelos/hooks/useParalelos';
import { usePeriodos } from '@/features/periodos/hooks/usePeriodos';
import { cn } from '@/lib/utils';

import { evaluacionesService } from '../services/evaluaciones.service';
import type { EvaluacionDetalle } from '../types';

const ENTRADA =
    'w-full rounded-lg border bg-card px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400';

function contarPalabras(texto: string): number {
    const limpio = texto.trim();
    return limpio ? limpio.split(/\s+/).length : 0;
}



function Campo({
    id,
    etiqueta,
    opcional,
    ayuda,
    error,
    children,
}: {
    id: string;
    etiqueta: string;
    opcional?: boolean;
    ayuda?: ReactNode;
    error?: string;
    children: ReactNode;
}) {
    return (
        <div>
            <label
                htmlFor={id}
                className="mb-1.5 block text-sm font-semibold text-slate-900 dark:text-slate-100"
            >
                {etiqueta}
                {opcional && (
                    <span className="ml-1 font-normal text-slate-400">(opcional)</span>
                )}
            </label>

            {children}

            {error ? (
                <p id={`${id}-descripcion`} role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">
                    {error}
                </p>
            ) : ayuda ? (
                <p id={`${id}-descripcion`} className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                    {ayuda}
                </p>
            ) : null}
        </div>
    );
}

export default function EvaluacionInfoForm({
    evaluacion,
}: {
    /** Si viene, el formulario funciona en modo edición. */
    evaluacion?: EvaluacionDetalle;
}) {
    const router = useRouter();

    const {
        periodos,
        isLoading: cargandoPeriodos,
        error: errorPeriodos,
    } = usePeriodos();

    const {
        paralelos,
        cargando: cargandoParalelos,
        error: errorParalelos,
    } = useParalelos();

    const materiaOriginalId = evaluacion?.materia?.materia_id ?? null;
    const semestreOriginalId = evaluacion?.semestre.semestre_id ?? null;
    const paralelosOriginales = evaluacion?.paralelos ?? [];

    const [titulo, setTitulo] = useState(evaluacion?.titulo ?? '');
    const [periodoElegido, setPeriodoElegido] = useState<number | null>(
        evaluacion?.semestre.semestre_id ?? null,
    );
    const [materiaId, setMateriaId] = useState<number | null>(materiaOriginalId);
    const [paraleloId, setParaleloId] = useState<number | null>(
        evaluacion?.paralelos[0]?.paralelo_id ?? null,
    );
    const [instrucciones, setInstrucciones] = useState(
        evaluacion?.instrucciones ?? '',
    );

    const [intentoGuardar, setIntentoGuardar] = useState(false);
    const [enviando, setEnviando] = useState(false);
    const [errorEnvio, setErrorEnvio] = useState('');
    const [confirmacionAbierta, setConfirmacionAbierta] = useState(false);

    // Evita que dos clics rápidos (o Enter + clic) envíen dos solicitudes.
    const enviandoRef = useRef(false);

    // El periodo arranca en el vigente (o el primero) hasta que el docente elija otro.
    const periodoVigente = periodos.find((p) => p.activo) ?? periodos[0];
    const periodoId = periodoElegido ?? periodoVigente?.semestre_id ?? null;
    const periodo = periodos.find((p) => p.semestre_id === periodoId);

    const materias = periodo?.materias ?? [];
    const paralelosDisponibles = paralelos.filter(
        (p) => p.materia_id === materiaId && p.semestre_id === periodoId,
    );

    const errores = {
        titulo: titulo.trim() ? '' : 'Escribe el nombre de la evaluación.',
        materia: materiaId ? '' : 'Selecciona una materia.',
        paralelo: paraleloId ? '' : 'Selecciona un paralelo.',
    };
    const hayErrores = Object.values(errores).some(Boolean);

    // Los errores solo se muestran después del primer intento de guardar.
    const mostrar = (mensaje: string) => (intentoGuardar ? mensaje : '');

    const palabras = contarPalabras(instrucciones);

    /**
     * Debe coincidir con `ExamenService.update`: el reinicio ocurre cuando
     * cambia la materia, cambia el semestre o se elige un paralelo que no
     * estaba asociado a la evaluación. Título e instrucciones no lo provocan.
     */
    const reiniciaraAsignacion =
        Boolean(evaluacion) &&
        (materiaId !== materiaOriginalId ||
            periodoId !== semestreOriginalId ||
            (paraleloId !== null &&
                !paralelosOriginales.some(
                    (paralelo) => paralelo.paralelo_id === paraleloId,
                )));

    function alCambiarPeriodo(valor: string) {
        setPeriodoElegido(Number(valor) || null);
        setMateriaId(null);
        setParaleloId(null);
    }

    function alCambiarMateria(valor: string) {
        setMateriaId(Number(valor) || null);
        setParaleloId(null);
    }

    async function enviarFormulario() {
        if (enviandoRef.current) return;
        if (periodoId === null || materiaId === null || paraleloId === null) {
            return;
        }

        enviandoRef.current = true;
        setEnviando(true);
        setErrorEnvio('');

        try {
            if (evaluacion) {
                await evaluacionesService.update(evaluacion.examen_id, {
                    titulo: titulo.trim(),
                    materia_id: materiaId,
                    semestre_id: periodoId,
                    paralelo_id: paraleloId,
                    // "" permite borrar las instrucciones.
                    instrucciones: instrucciones.trim(),
                });

                setConfirmacionAbierta(false);
                router.push(ROUTES.docente.evaluacionPreguntas(evaluacion.examen_id));
            } else {
                const creada = await evaluacionesService.create({
                    titulo: titulo.trim(),
                    materia_id: materiaId,
                    semestre_id: periodoId,
                    paralelo_id: paraleloId,
                    instrucciones: instrucciones.trim() || undefined,
                });

                if (!creada?.examen_id) {
                    throw new Error(
                        'La evaluación se creó pero no devolvió un identificador válido.',
                    );
                }

                router.push(ROUTES.docente.evaluacionPreguntas(creada.examen_id));
            }
        } catch (error) {
            enviandoRef.current = false;
            setConfirmacionAbierta(false);
            setErrorEnvio(
                mensajeDeError(
                    error,
                    'No se pudo guardar la evaluación. Inténtalo de nuevo.',
                ),
            );
            setEnviando(false); // antes quedaba bloqueado tras un error
        }
    }

    function guardar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault();
        if (enviandoRef.current) return;

        setIntentoGuardar(true);
        setErrorEnvio('');

        if (hayErrores || periodoId === null || materiaId === null || paraleloId === null) {
            return;
        }

        // La confirmación se pide antes de llamar al backend, nunca después.
        if (evaluacion && reiniciaraAsignacion) {
            setConfirmacionAbierta(true);
            return;
        }

        void enviarFormulario();
    }

    function confirmarCambios() {
        void enviarFormulario();
    }

    function cancelarConfirmacion() {
        if (enviandoRef.current) return;
        setConfirmacionAbierta(false);
    }

    const cargando = cargandoPeriodos || cargandoParalelos;
    const errorDatos = errorPeriodos || errorParalelos;
    const sinPeriodos = !cargandoPeriodos && !errorPeriodos && periodos.length === 0;

    return (
        <form onSubmit={guardar} noValidate>
            <div className="space-y-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-5 shadow-sm sm:p-6">
                {errorDatos && (
                    <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                        {errorDatos}
                    </p>
                )}

                {sinPeriodos && (
                    <p className="rounded-lg bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-800 dark:text-amber-100">
                        Aún no tienes periodos académicos.{' '}
                        <Link href={ROUTES.docente.periodos} className="font-medium underline">
                            Crea uno en Mis periodos
                        </Link>{' '}
                        para poder crear evaluaciones.
                    </p>
                )}

                <Campo id="titulo" etiqueta="Nombre de la evaluación" error={mostrar(errores.titulo)}>
                    <input
                        id="titulo"
                        type="text"
                        value={titulo}
                        onChange={(e) => setTitulo(e.target.value)}
                        maxLength={200}
                        placeholder="Ej. Parcial 1 — Programación lineal"
                        aria-invalid={Boolean(mostrar(errores.titulo))}
                        aria-describedby="titulo-descripcion"
                        className={cn(ENTRADA, 'h-10', mostrar(errores.titulo) ? 'border-red-400' : 'border-slate-200 dark:border-slate-800')}
                    />
                </Campo>

                <div className="grid gap-5 sm:grid-cols-2">
                    <Campo id="materia" etiqueta="Materia" error={mostrar(errores.materia)}>
                        <select
                            id="materia"
                            value={materiaId ?? ''}
                            onChange={(e) => alCambiarMateria(e.target.value)}
                            disabled={cargando || materias.length === 0}
                            aria-invalid={Boolean(mostrar(errores.materia))}
                            aria-describedby="materia-descripcion"
                            className={cn(ENTRADA, 'h-10', mostrar(errores.materia) ? 'border-red-400' : 'border-slate-200 dark:border-slate-800')}
                        >
                            <option value="">
                                {materias.length === 0 && !cargando
                                    ? 'Este periodo no tiene materias'
                                    : 'Selecciona una materia'}
                            </option>
                            {materias.map((materia) => (
                                <option key={materia.materia_id} value={materia.materia_id}>
                                    {materia.nombre}
                                </option>
                            ))}
                        </select>
                    </Campo>

                    <Campo id="periodo" etiqueta="Periodo académico">
                        <select
                            id="periodo"
                            value={periodoId ?? ''}
                            onChange={(e) => alCambiarPeriodo(e.target.value)}
                            disabled={cargando || periodos.length === 0}
                            className={cn(ENTRADA, 'h-10 border-slate-200 dark:border-slate-800')}
                        >
                            {periodos.length === 0 && <option value="">Sin periodos</option>}
                            {periodos.map((p) => (
                                <option key={p.semestre_id} value={p.semestre_id}>
                                    {p.gestion}
                                    {p.activo ? ' (vigente)' : ''}
                                </option>
                            ))}
                        </select>
                    </Campo>
                </div>

                <Campo
                    id="paralelo"
                    etiqueta="Paralelo o contexto"
                    error={mostrar(errores.paralelo)}
                    ayuda="Podrás asignar más paralelos o estudiantes específicos en el paso 4."
                >
                    <select
                        id="paralelo"
                        value={paraleloId ?? ''}
                        onChange={(e) => setParaleloId(Number(e.target.value) || null)}
                        disabled={cargando || materiaId === null || paralelosDisponibles.length === 0}
                        aria-invalid={Boolean(mostrar(errores.paralelo))}
                        aria-describedby="paralelo-descripcion"
                        className={cn(ENTRADA, 'h-10', mostrar(errores.paralelo) ? 'border-red-400' : 'border-slate-200 dark:border-slate-800')}
                    >
                        <option value="">
                            {materiaId === null
                                ? 'Primero elige una materia'
                                : paralelosDisponibles.length === 0
                                    ? 'Esta materia no tiene paralelos en este periodo'
                                    : 'Selecciona un paralelo'}
                        </option>
                        {paralelosDisponibles.map((paralelo) => (
                            <option key={paralelo.paralelo_id} value={paralelo.paralelo_id}>
                                {paralelo.nombre_paralelo}
                            </option>
                        ))}
                    </select>
                </Campo>

                <Campo
                    id="instrucciones"
                    etiqueta="Instrucciones"
                    opcional
                    ayuda={`${palabras} ${palabras === 1 ? 'palabra' : 'palabras'}`}
                >
                    <textarea
                        id="instrucciones"
                        value={instrucciones}
                        onChange={(e) => setInstrucciones(e.target.value)}
                        maxLength={5000}
                        rows={5}
                        placeholder="Indica a los estudiantes cómo deben responder, qué materiales pueden usar, etc."
                        aria-describedby="instrucciones-descripcion"
                        className={cn(ENTRADA, 'min-h-32 resize-y border-slate-200 dark:border-slate-800 py-2.5')}
                    />
                </Campo>

                {evaluacion && materiaId !== materiaOriginalId ? (
                    <p className="rounded-lg bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-800 dark:text-amber-100" role="status">
                        Al cambiar la materia se reiniciarán los criterios por tema del
                        modo aleatorio. Las preguntas elegidas manualmente se conservan.
                    </p>
                ) : null}
            </div>

            {errorEnvio && (
                <p className="mt-4 text-sm text-red-600 dark:text-red-400" role="alert">
                    {errorEnvio}
                </p>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                <LinkButton href={ROUTES.docente.evaluaciones}>Cancelar</LinkButton>

                <input
                    type="submit"
                    disabled={enviando}
                    className="inline-flex h-9 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
                    value={enviando ? 'Guardando...' : 'Siguiente →'}
                />
            </div>

            <ConfirmDialog
                abierto={confirmacionAbierta}
                titulo="¿Confirmar cambio y reinicio de asignaciones?"
                onConfirmar={confirmarCambios}
                onCancelar={cancelarConfirmacion}
                procesando={enviando}
            >
                <p>
                    Al modificar la materia, el semestre o el paralelo principal,
                    se reiniciará la asignación actual de esta evaluación.
                </p>
                <p>Esto significa que:</p>
                <ul className="list-disc space-y-1 pl-5">
                    <li>Se eliminará la selección individual actual de estudiantes.</li>
                    <li>La evaluación volverá al modo de asignación por paralelos.</li>
                    <li>Se conservará únicamente el paralelo principal seleccionado.</li>
                    <li>
                        Deberás revisar y configurar nuevamente los destinatarios
                        antes de publicar la evaluación.
                    </li>
                </ul>
            </ConfirmDialog>
        </form>
    );
}

