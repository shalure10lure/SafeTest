'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Loader2, Plus, Sparkles, Trash2 } from 'lucide-react';

import LinkButton from '@/components/ui/LinkButton';
import { ROUTES } from '@/constants/routes';
import { useMateriales } from '@/features/materiales/hooks/useMateriales';
import { useMaterias } from '@/features/materias/hooks/useMaterias';
import Campo from '@/features/preguntas/components/Campo';
import { TIPOS_PREGUNTA_FORMULARIO } from '@/features/preguntas/tipos';
import type {
    DificultadPregunta,
    TipoRespuestaPregunta,
} from '@/features/preguntas/types';
import { useTemas } from '@/features/temas/hooks/useTemas';
import { cn } from '@/lib/utils';

import { esMaterialSeleccionableParaIa } from '../elegibilidad';
import {
    DESCRIPCIONES_DIFICULTAD,
    ETIQUETAS_DIFICULTAD,
    etiquetaTipo,
} from '../etiquetas';
import { useGeneracionesIaLote } from '../hooks/useGeneracionesIaLote';
import {
    construirDtoIa,
    MAX_MATERIALES_CONTEXTO,
    validarFormularioIa,
} from '../validacion';
import EstadoLoteIaPanel from './EstadoLoteIaPanel';
import ResumenConfiguracionIa from './ResumenConfiguracionIa';
import SelectorMaterialesIa from './SelectorMaterialesIa';

const ENTRADA =
    'min-h-11 w-full min-w-0 rounded-lg border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground';

interface BloqueIa {
    id: string;
    tipo: TipoRespuestaPregunta;
    cantidad: string;
    dificultad: DificultadPregunta | '';
}

let contadorBloques = 0;
function nuevoBloque(tipo: TipoRespuestaPregunta = 'opcion_unica'): BloqueIa {
    contadorBloques += 1;
    return { id: `b${contadorBloques}`, tipo, cantidad: '5', dificultad: '' };
}

export default function GeneracionIaForm({
    onLoteActualizado,
}: {
    /** Se llama cuando cambia el estado de las generaciones (para refrescar el historial). */
    onLoteActualizado?: () => void;
}) {
    const {
        materias,
        isLoading: cargandoMaterias,
        error: errorMaterias,
        refetch: recargarMaterias,
    } = useMaterias();
    const {
        temas,
        isLoading: cargandoTemas,
        error: errorTemas,
        refetch: recargarTemas,
    } = useTemas();
    const {
        materiales,
        isLoading: cargandoMateriales,
        error: errorCargaMateriales,
        cargar: recargarMateriales,
    } = useMateriales();

    const [materiaId, setMateriaId] = useState('');
    const [temaId, setTemaId] = useState('');
    const [bloques, setBloques] = useState<BloqueIa[]>([nuevoBloque()]);
    const [intentoEnvio, setIntentoEnvio] = useState(false);
    const [materialIds, setMaterialIds] = useState<number[]>([]);

    const lote = useGeneracionesIaLote();
    const { enviando, siguiendo } = lote;

    // Refresca el historial al enviar y cuando todas terminan.
    useEffect(() => {
        if (lote.items.length > 0 && !siguiendo) onLoteActualizado?.();
    }, [lote.items.length, siguiendo, onLoteActualizado]);

    const materiasActivas = useMemo(
        () => materias.filter((materia) => materia.activo),
        [materias],
    );

    const temasDeMateria = useMemo(() => {
        const id = Number(materiaId);

        if (!materiaId || !Number.isInteger(id)) return [];

        return temas.filter((tema) => tema.materia_id === id);
    }, [temas, materiaId]);

    const materialesSeleccionables = useMemo(
        () => materiales.filter(esMaterialSeleccionableParaIa),
        [materiales],
    );

    const materialesOrdenados = useMemo(() => {
        const materiaSeleccionada = Number(materiaId);

        return [...materiales].sort((a, b) => {
            const aEsDeMateria = a.materia_id === materiaSeleccionada;
            const bEsDeMateria = b.materia_id === materiaSeleccionada;

            if (aEsDeMateria !== bEsDeMateria) return aEsDeMateria ? -1 : 1;

            return a.titulo.localeCompare(b.titulo, 'es');
        });
    }, [materiales, materiaId]);

    // Un tema solo cuenta si sigue perteneciendo a la materia seleccionada.
    const temaIdValido = useMemo(() => {
        const id = Number(temaId);

        if (!temaId || !Number.isInteger(id)) return '';

        return temasDeMateria.some((tema) => tema.tema_id === id)
            ? temaId
            : '';
    }, [temaId, temasDeMateria]);

    // Si un material deja de ser autorizado o se recarga la lista, no se envía.
    const materialIdsSeleccionados = useMemo(() => {
        const seleccionables = new Set(
            materialesSeleccionables.map(
                (material) => material.material_id,
            ),
        );

        return materialIds.filter((id) => seleccionables.has(id));
    }, [materialIds, materialesSeleccionables]);

    const cargandoDatos = cargandoMaterias || cargandoTemas;
    const bloqueado = enviando || siguiendo;
    const puedeEnviar =
        !bloqueado &&
        !cargandoDatos &&
        materiasActivas.length > 0;

    // Cada bloque se valida con las mismas reglas del backend.
    const validacionBloques = bloques.map((bloque) =>
        validarFormularioIa({
            materiaId,
            temaId: temaIdValido,
            tipo: bloque.tipo,
            cantidad: bloque.cantidad,
            dificultad: bloque.dificultad,
            materialIds: materialIdsSeleccionados,
            temasDeMateria,
            materialesSeleccionables,
        }),
    );
    const erroresComunes = validacionBloques[0]?.errores ?? {};
    const tiposRepetidos = new Set<string>();
    const duplicados = new Set<string>();
    for (const bloque of bloques) {
        const llave = `${bloque.tipo}|${bloque.dificultad}`;
        if (tiposRepetidos.has(llave)) duplicados.add(bloque.id);
        tiposRepetidos.add(llave);
    }
    const hayErrores =
        validacionBloques.some((v) => v.hayErrores) || duplicados.size > 0;

    // Lista de lo que falta, en lenguaje claro, para el aviso general.
    const faltantes: string[] = [];
    if (erroresComunes.materia) faltantes.push('la materia');
    if (erroresComunes.tema) faltantes.push('el tema');
    if (erroresComunes.materiales) faltantes.push('al menos un material autorizado');
    if (validacionBloques.some((v) => v.errores.dificultad)) faltantes.push('la dificultad de cada tipo');
    if (validacionBloques.some((v) => v.errores.cantidad)) faltantes.push('una cantidad válida (1 a 50)');
    if (duplicados.size > 0) faltantes.push('quitar los bloques repetidos (mismo tipo y dificultad)');

    const totalPreguntas = bloques.reduce((suma, b) => suma + (Number(b.cantidad) || 0), 0);

    const materiaSeleccionada =
        materiasActivas.find(
            (materia) => materia.materia_id === Number(materiaId),
        )?.nombre ?? 'Sin seleccionar';
    const temaSeleccionado =
        temasDeMateria.find((tema) => tema.tema_id === Number(temaIdValido))
            ?.nombre_tema ?? 'Sin seleccionar';
    const tipoSeleccionado = bloques
        .map((b) => `${b.cantidad || '?'} ${etiquetaTipo(b.tipo)}${b.dificultad ? ` (${ETIQUETAS_DIFICULTAD[b.dificultad]})` : ''}`)
        .join(' · ');
    const dificultadSeleccionada = bloques.every((b) => b.dificultad)
        ? 'Definida por tipo'
        : 'Sin seleccionar';
    const cantidadResumen = totalPreguntas > 0 ? `${totalPreguntas} preguntas en total` : 'Sin definir';
    const materialesResumen = materialIdsSeleccionados.map((id) => {
        const material = materiales.find(
            (item) => item.material_id === id,
        );

        return {
            material_id: id,
            titulo: material?.titulo ?? `Material #${id}`,
        };
    });

    // Los errores solo se muestran después de pulsar «Generar preguntas».
    function mostrar(mensaje?: string): string {
        return intentoEnvio && mensaje ? mensaje : '';
    }

    function cambiarMateria(valor: string) {
        setMateriaId(valor);
        setTemaId('');
    }

    function cambiarMateriales(ids: number[]) {
        setMaterialIds(ids);
    }

    function cambiarBloque(id: string, cambio: Partial<BloqueIa>) {
        setBloques((actuales) => actuales.map((b) => (b.id === id ? { ...b, ...cambio } : b)));
    }

    function agregarBloque() {
        const usados = new Set(bloques.map((b) => b.tipo));
        const libre = TIPOS_PREGUNTA_FORMULARIO.find((t) => !usados.has(t.valor));
        setBloques((actuales) => [...actuales, nuevoBloque(libre?.valor)]);
    }

    function quitarBloque(id: string) {
        setBloques((actuales) => (actuales.length > 1 ? actuales.filter((b) => b.id !== id) : actuales));
    }

    async function enviar(evento: FormEvent<HTMLFormElement>) {
        evento.preventDefault();
        setIntentoEnvio(true);

        if (hayErrores) return;

        await lote.crearLote(
            bloques.map((bloque) =>
                construirDtoIa({
                    materiaId,
                    temaId: temaIdValido,
                    tipo: bloque.tipo,
                    cantidad: bloque.cantidad,
                    dificultad: bloque.dificultad,
                    materialIds: materialIdsSeleccionados,
                    temasDeMateria,
                    materialesSeleccionables,
                }),
            ),
        );
    }

    const errorMateria = mostrar(erroresComunes.materia);
    const errorTema = mostrar(erroresComunes.tema);
    const errorMateriales = mostrar(erroresComunes.materiales);

    return (
        <form onSubmit={enviar} noValidate className="@container min-w-0 space-y-5">
            <EstadoLoteIaPanel items={lote.items} onReiniciar={lote.reiniciar} />

            <div className="grid min-w-0 gap-5 @min-[950px]:grid-cols-[minmax(0,1fr)_19rem] @min-[950px]:items-start">
                <div className="@container min-w-0 space-y-5">
                    <section className="rounded-xl border border-border bg-card p-3 shadow-sm sm:p-6">
                        <div>
                            <h2 className="text-sm font-semibold text-foreground">
                                Configuración de la generación
                            </h2>
                            <p className="mt-1 text-sm text-muted-foreground">
                                Elige una materia activa, uno de sus temas y el
                                formato de las preguntas que quieres obtener.
                            </p>
                        </div>

                        {(errorMaterias || errorTemas) && (
                            <div
                                role="alert"
                                className="mt-4 flex flex-col items-start gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-800 dark:text-amber-100"
                            >
                                <p>
                                    {[errorMaterias, errorTemas]
                                        .filter(Boolean)
                                        .join(' ')}
                                </p>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (errorMaterias) {
                                            void recargarMaterias();
                                        }
                                        if (errorTemas) {
                                            void recargarTemas();
                                        }
                                    }}
                                    className="inline-flex min-h-10 items-center rounded-lg border border-amber-300 dark:border-amber-800 bg-card px-3 text-xs font-medium text-amber-800 dark:text-amber-100 transition-colors hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600"
                                >
                                    Reintentar carga
                                </button>
                            </div>
                        )}

                        {intentoEnvio && hayErrores && (
                            <p
                                role="alert"
                                className="mt-4 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300"
                            >
                                Antes de generar falta: {faltantes.join(', ')}.
                            </p>
                        )}

                        <div className="mt-4 grid gap-4 @min-[440px]:grid-cols-2 @min-[760px]:grid-cols-3">
                            <Campo
                                id="materia-ia"
                                etiqueta="Materia"
                                error={errorMateria}
                            >
                                <select
                                    id="materia-ia"
                                    name="materia"
                                    value={materiaId}
                                    onChange={(evento) =>
                                        cambiarMateria(evento.target.value)
                                    }
                                    disabled={
                                        cargandoMaterias ||
                                        bloqueado ||
                                        materiasActivas.length === 0
                                    }
                                    aria-invalid={Boolean(errorMateria)}
                                    aria-describedby={
                                        errorMateria
                                            ? 'materia-ia-descripcion'
                                            : undefined
                                    }
                                    className={cn(
                                        ENTRADA,
                                        errorMateria
                                            ? 'border-red-300 dark:border-red-800'
                                            : 'border-border',
                                    )}
                                >
                                    <option value="">
                                        {cargandoMaterias
                                            ? 'Cargando materias...'
                                            : materiasActivas.length === 0
                                              ? 'No tienes materias activas'
                                              : 'Selecciona una materia'}
                                    </option>

                                    {materiasActivas.map((materia) => (
                                        <option
                                            key={materia.materia_id}
                                            value={materia.materia_id}
                                        >
                                            {materia.nombre}
                                        </option>
                                    ))}
                                </select>

                                {!cargandoMaterias &&
                                    materiasActivas.length === 0 && (
                                        <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
                                            Primero crea una materia en{' '}
                                            <Link
                                                href={ROUTES.docente.materias}
                                                className="font-medium underline"
                                            >
                                                Mis materias
                                            </Link>
                                            .
                                        </p>
                                    )}
                            </Campo>

                            <Campo
                                id="tema-ia"
                                etiqueta="Tema"
                                error={errorTema}
                            >
                                <select
                                    id="tema-ia"
                                    name="tema"
                                    value={temaIdValido}
                                    onChange={(evento) => {
                                        setTemaId(evento.target.value);
                                    }}
                                    disabled={
                                        !materiaId ||
                                        cargandoTemas ||
                                        bloqueado ||
                                        temasDeMateria.length === 0
                                    }
                                    aria-invalid={Boolean(errorTema)}
                                    aria-describedby={
                                        errorTema
                                            ? 'tema-ia-descripcion'
                                            : undefined
                                    }
                                    className={cn(
                                        ENTRADA,
                                        errorTema
                                            ? 'border-red-300 dark:border-red-800'
                                            : 'border-border',
                                    )}
                                >
                                    <option value="">
                                        {!materiaId
                                            ? 'Primero elige una materia'
                                            : cargandoTemas
                                              ? 'Cargando temas...'
                                              : temasDeMateria.length === 0
                                                ? 'Esta materia no tiene temas'
                                                : 'Selecciona un tema'}
                                    </option>

                                    {temasDeMateria.map((tema) => (
                                        <option
                                            key={tema.tema_id}
                                            value={tema.tema_id}
                                        >
                                            {tema.nombre_tema}
                                        </option>
                                    ))}
                                </select>

                                {materiaId &&
                                    !cargandoTemas &&
                                    temasDeMateria.length === 0 && (
                                        <p className="mt-1.5 text-xs text-amber-700 dark:text-amber-300">
                                            Esta materia no tiene temas.{' '}
                                            <Link
                                                href={ROUTES.docente.temaNuevo}
                                                className="font-medium underline"
                                            >
                                                Crear tema
                                            </Link>
                                        </p>
                                    )}
                            </Campo>
                        </div>

                        <div className="mt-6 space-y-3">
                            <div>
                                <h3 className="text-sm font-semibold text-foreground">
                                    Tipos de pregunta
                                </h3>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Agrega uno o varios tipos, con su cantidad y su dificultad. Por ejemplo:
                                    4 de verdadero o falso fáciles y 5 de desarrollo difíciles.
                                </p>
                            </div>

                            {bloques.map((bloque, indice) => {
                                const v = validacionBloques[indice]?.errores ?? {};
                                const errCantidad = mostrar(v.cantidad);
                                const errDificultad = mostrar(v.dificultad);
                                const repetido = intentoEnvio && duplicados.has(bloque.id);
                                return (
                                    <div
                                        key={bloque.id}
                                        className="grid gap-3 rounded-lg border border-border bg-muted/30 p-3 @min-[560px]:grid-cols-[minmax(0,1.4fr)_6rem_minmax(0,1fr)_auto] @min-[560px]:items-start"
                                    >
                                        <Campo id={`tipo-ia-${bloque.id}`} etiqueta="Tipo" error={repetido ? 'Ya tienes este tipo con esta dificultad.' : ''}>
                                            <select
                                                id={`tipo-ia-${bloque.id}`}
                                                value={bloque.tipo}
                                                onChange={(e) =>
                                                    cambiarBloque(bloque.id, { tipo: e.target.value as TipoRespuestaPregunta })
                                                }
                                                disabled={bloqueado}
                                                className={cn(ENTRADA, repetido ? 'border-red-300 dark:border-red-800' : 'border-border')}
                                            >
                                                {TIPOS_PREGUNTA_FORMULARIO.map((info) => (
                                                    <option key={info.valor} value={info.valor}>
                                                        {info.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </Campo>

                                        <Campo id={`cantidad-ia-${bloque.id}`} etiqueta="Cantidad" error={errCantidad}>
                                            <input
                                                id={`cantidad-ia-${bloque.id}`}
                                                type="number"
                                                inputMode="numeric"
                                                min={1}
                                                max={50}
                                                value={bloque.cantidad}
                                                onChange={(e) => cambiarBloque(bloque.id, { cantidad: e.target.value })}
                                                disabled={bloqueado}
                                                aria-invalid={Boolean(errCantidad)}
                                                className={cn(ENTRADA, errCantidad ? 'border-red-300 dark:border-red-800' : 'border-border')}
                                            />
                                        </Campo>

                                        <Campo
                                            id={`dificultad-ia-${bloque.id}`}
                                            etiqueta="Dificultad"
                                            error={errDificultad}
                                            ayuda={bloque.dificultad ? DESCRIPCIONES_DIFICULTAD[bloque.dificultad] : undefined}
                                        >
                                            <select
                                                id={`dificultad-ia-${bloque.id}`}
                                                value={bloque.dificultad}
                                                onChange={(e) =>
                                                    cambiarBloque(bloque.id, { dificultad: e.target.value as DificultadPregunta | '' })
                                                }
                                                disabled={bloqueado}
                                                aria-invalid={Boolean(errDificultad)}
                                                className={cn(ENTRADA, errDificultad ? 'border-red-300 dark:border-red-800' : 'border-border')}
                                            >
                                                <option value="">Selecciona…</option>
                                                <option value="facil">Fácil</option>
                                                <option value="media">Media</option>
                                                <option value="dificil">Difícil</option>
                                            </select>
                                        </Campo>

                                        <div className="@min-[560px]:pt-6">
                                            <button
                                                type="button"
                                                onClick={() => quitarBloque(bloque.id)}
                                                disabled={bloqueado || bloques.length === 1}
                                                aria-label={`Quitar el tipo ${indice + 1}`}
                                                className="inline-flex size-11 items-center justify-center rounded-lg border border-destructive/30 bg-destructive/10 text-destructive transition-colors hover:bg-destructive/20 disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                <Trash2 className="size-4" aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}

                            <button
                                type="button"
                                onClick={agregarBloque}
                                disabled={bloqueado || bloques.length >= TIPOS_PREGUNTA_FORMULARIO.length * 3}
                                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/10 px-4 text-sm font-medium text-primary transition-colors hover:bg-primary/20 disabled:opacity-50"
                            >
                                <Plus className="size-4" aria-hidden="true" />
                                Agregar otro tipo
                            </button>
                        </div>
                    </section>

                    <SelectorMaterialesIa
                        materiales={materialesOrdenados}
                        isLoading={cargandoMateriales}
                        error={errorCargaMateriales}
                        seleccionados={materialIdsSeleccionados}
                        deshabilitado={bloqueado}
                        errorValidacion={errorMateriales}
                        onCambiar={cambiarMateriales}
                        onReintentar={() => void recargarMateriales()}
                    />
                </div>

                <aside className="space-y-5 @min-[950px]:sticky @min-[950px]:top-4">
                    <ResumenConfiguracionIa
                        materia={materiaSeleccionada}
                        tema={temaSeleccionado}
                        tipo={tipoSeleccionado}
                        cantidad={cantidadResumen}
                        dificultad={dificultadSeleccionada}
                        materiales={materialesResumen.slice(
                            0,
                            MAX_MATERIALES_CONTEXTO,
                        )}
                    />
                </aside>
            </div>

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <LinkButton href={ROUTES.docente.preguntas}>
                    Cancelar
                </LinkButton>

                <div className="flex flex-col items-stretch gap-2 sm:items-end">
                    {siguiendo && (
                        <p className="text-xs text-muted-foreground">
                            Hay generaciones en curso. Podrás iniciar otras
                            cuando terminen.
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={!puedeEnviar}
                        aria-busy={enviando}
                        className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-60"
                    >
                        {enviando ? (
                            <Loader2
                                className="size-4 animate-spin"
                                aria-hidden="true"
                            />
                        ) : (
                            <Sparkles
                                className="size-4"
                                aria-hidden="true"
                            />
                        )}
                        {enviando
                            ? 'Enviando solicitud...'
                            : bloques.length > 1 ? `Generar ${totalPreguntas} preguntas` : 'Generar preguntas'}
                    </button>
                </div>
            </div>
        </form>
    );
}


