'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { Badge } from '@/components/ui/Card';
import LinkButton from '@/components/ui/LinkButton';
import { ROUTES } from '@/constants/routes';
import { cn } from '@/lib/utils';
import { ETIQUETAS_DIFICULTAD } from '@/features/iageneracion/etiquetas';

import { formatearDuracion, formatearFechaHora } from '../configuracion';
import {
    formatearPuntos,
    formatearPuntajeUniforme,
    parsearPuntaje,
    parsearPuntajeUniforme,
    puntajesIguales,
    puntajesUniformesIguales,
    sumarPuntos,
} from '../formato';
import { mensajeDeError, problemasDeError } from '../mensaje-error';
import { evaluacionesService } from '../services/evaluaciones.service';
import type {
    MotivoPreguntaSinPuntaje,
    PreguntaPoolResumen,
    ProblemaPublicacion,
    PuntajePreguntaSeleccion,
    PuntajeTemaSeleccion,
    ResumenEvaluacion,
    TemaPuntajeResumen,
} from '../types';
import SeccionConfiguracion from './SeccionConfiguracion';

/** Cuántos nombres se muestran antes de resumir con "+N más". */
const MAX_CHIPS = 8;

const MOTIVO_SIN_PUNTAJE: Record<MotivoPreguntaSinPuntaje, string> = {
    sin_incisos: 'No tiene incisos.',
    inciso_sin_puntaje: 'Tiene incisos sin un puntaje mayor que 0.',
    puntaje_no_finito: 'El puntaje no es un número válido.',
};

const RUTA_PASO: Record<number, (id: number) => string> = {
    1: ROUTES.docente.evaluacionEditar,
    2: ROUTES.docente.evaluacionPreguntas,
    3: ROUTES.docente.evaluacionConfiguracion,
    4: ROUTES.docente.evaluacionAsignacion,
};

const BOTON_PRIMARIO =
    'inline-flex h-9 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60';

const BOTON_SECUNDARIO =
    'inline-flex h-9 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-4 text-sm font-medium text-slate-800 dark:text-slate-100 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600';

function FilaResumen({
    etiqueta,
    valor,
}: {
    etiqueta: string;
    valor: ReactNode;
}) {
    return (
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-slate-100 dark:border-slate-800 py-2.5 first:border-t-0 first:pt-0 last:pb-0">
            <dt className="text-sm text-slate-500 dark:text-slate-400">{etiqueta}</dt>
            <dd className="min-w-0 max-w-full break-words text-right text-sm font-medium text-slate-900 dark:text-slate-100">{valor}</dd>
        </div>
    );
}

function EnlaceEditar({ href }: { href: string }) {
    return (
        <Link
            href={href}
            className="rounded text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
            Editar
        </Link>
    );
}

function textoSegunPuntaje(pregunta: PreguntaPoolResumen): string {
    return pregunta.puntaje_maximo === null
        ? ''
        : formatearPuntos(pregunta.puntaje_maximo);
}

/** Estado editable de los puntajes, indexado por pregunta. */
function textosDePuntajes(
    preguntas: PreguntaPoolResumen[],
): Record<number, string> {
    return Object.fromEntries(
        preguntas.map((pregunta) => [
            pregunta.pregunta_id,
            textoSegunPuntaje(pregunta),
        ]),
    );
}

function textoSegunPuntajeTema(tema: TemaPuntajeResumen): string {
    if (
        tema.puntaje_por_pregunta !== null &&
        tema.puntaje_por_pregunta !== undefined
    ) {
        return formatearPuntajeUniforme(tema.puntaje_por_pregunta);
    }

    if (tema.puntaje_maximo !== null && tema.cantidad_seleccionada > 0) {
        return formatearPuntajeUniforme(
            tema.puntaje_maximo / tema.cantidad_seleccionada,
        );
    }

    return '';
}

/** Estado editable de los puntajes uniformes por tema. */
function textosDePuntajesTemas(
    temas: TemaPuntajeResumen[],
): Record<number, string> {
    return Object.fromEntries(
        temas.map((tema) => [tema.tema_id, textoSegunPuntajeTema(tema)]),
    );
}

/** Total del tema redondeado a centavos, igual que lo valida el backend. */
function totalDelTema(valor: number, cantidad: number): number {
    return Number((valor * cantidad).toFixed(2));
}

function Contenido({ datos: datosIniciales }: { datos: ResumenEvaluacion }) {
    const router = useRouter();
    
    const [datos, setDatos] = useState(datosIniciales);
    const [mostrarTodos, setMostrarTodos] = useState(false);
    const [publicando, setPublicando] = useState(false);
    const [error, setError] = useState('');
    const [problemas, setProblemas] = useState<ProblemaPublicacion[]>([]);
    const [publicandoRespuestas, setPublicandoRespuestas] = useState(false);
    const [errorRespuestas, setErrorRespuestas] = useState('');
    const [respuestasPublicadasEn, setRespuestasPublicadasEn] = useState(
        datos.resultados_publicados_en,
    );
    const [textosPuntaje, setTextosPuntaje] = useState<Record<number, string>>(
        () => textosDePuntajes(datosIniciales.puntajes.preguntas),
    );
    const [textosPuntajeTema, setTextosPuntajeTema] = useState<
        Record<number, string>
    >(() => textosDePuntajesTemas(datosIniciales.puntajes.temas));
    const [guardandoPuntajes, setGuardandoPuntajes] = useState(false);
    const [errorPuntajes, setErrorPuntajes] = useState('');
    const [mensajePuntajes, setMensajePuntajes] = useState('');

    const examenId = datos.examen_id;

    const estudiantesVisibles = mostrarTodos
        ? datos.estudiantes_asignados
        : datos.estudiantes_asignados.slice(0, MAX_CHIPS);
    const publicada = datos.estado === 'publicado';
    const respuestasPublicadas = respuestasPublicadasEn !== null;
    const totalCriterios = datos.criterios.reduce(
        (suma, criterio) => suma + criterio.cantidad,
        0,
    );
    const puntajes = datos.puntajes;
    const esAleatorio = datos.modo_seleccion === 'aleatorio';
    const totalConfigurado = datos.puntaje_total;
    const puedeEditarManual =
        !esAleatorio &&
        !publicada &&
        puntajes.disponible &&
        puntajes.preguntas.length > 0 &&
        totalConfigurado !== null;
    const puedeEditarAleatorio =
        esAleatorio &&
        !publicada &&
        puntajes.temas.length > 0 &&
        totalConfigurado !== null;
    const puedeEditarPuntajes = puedeEditarManual || puedeEditarAleatorio;

    // Modo manual: un puntaje propio por pregunta seleccionada.
    const valoresPuntaje = puntajes.preguntas.map((pregunta) =>
        parsearPuntaje(textosPuntaje[pregunta.pregunta_id] ?? ''),
    );
    const puntajesValidos = valoresPuntaje.every((valor) => valor !== null);
    const sumaEditadaManual = puntajesValidos
        ? sumarPuntos(valoresPuntaje as number[])
        : null;

    // Modo aleatorio: un valor uniforme por pregunta de cada tema.
    const valoresPuntajeTema = puntajes.temas.map((tema) =>
        parsearPuntajeUniforme(textosPuntajeTema[tema.tema_id] ?? ''),
    );
    const temasValidos = valoresPuntajeTema.every((valor) => valor !== null);
    const totalesEditadosTema = temasValidos
        ? puntajes.temas.map((tema, indice) =>
            totalDelTema(
                valoresPuntajeTema[indice] as number,
                tema.cantidad_seleccionada,
            ),
        )
        : null;
    const sumaEditadaTemas =
        totalesEditadosTema === null
            ? null
            : sumarPuntos(totalesEditadosTema);

    const sumaEditada = puedeEditarManual
        ? sumaEditadaManual
        : puedeEditarAleatorio
            ? sumaEditadaTemas
            : null;
    const hayCambios = puedeEditarManual
        ? puntajes.preguntas.some((pregunta, indice) => {
            const valor = valoresPuntaje[indice];

            return (
                valor !== null &&
                (pregunta.puntaje_maximo === null ||
                    !puntajesIguales(valor, pregunta.puntaje_maximo))
            );
        })
        : puedeEditarAleatorio &&
        puntajes.temas.some((tema, indice) => {
            const valor = valoresPuntajeTema[indice];

            if (valor === null) return false;

            const referencia =
                tema.puntaje_por_pregunta ??
                (tema.puntaje_maximo !== null &&
                    tema.cantidad_seleccionada > 0
                    ? tema.puntaje_maximo / tema.cantidad_seleccionada
                    : null);

            return (
                referencia === null ||
                !puntajesUniformesIguales(valor, referencia)
            );
        });
    const coincideEditado =
        sumaEditada !== null &&
        totalConfigurado !== null &&
        puntajesIguales(sumaEditada, totalConfigurado);
    const valoresEditadosValidos = puedeEditarManual
        ? puntajesValidos
        : puedeEditarAleatorio
            ? temasValidos
            : false;
    const puedeGuardarPuntajes =
        puedeEditarPuntajes &&
        valoresEditadosValidos &&
        coincideEditado &&
        hayCambios &&
        !guardandoPuntajes;
    const suma = puedeEditarPuntajes ? sumaEditada : puntajes.puntaje_total;
    const coincideTotal =
        puntajes.disponible && suma !== null && totalConfigurado !== null
            ? puntajesIguales(suma, totalConfigurado)
            : null;
    const faltanPuntos =
        puedeEditarPuntajes &&
        sumaEditada !== null &&
        totalConfigurado !== null &&
        sumaEditada < totalConfigurado;
    const sobranPuntos =
        puedeEditarPuntajes &&
        sumaEditada !== null &&
        totalConfigurado !== null &&
        sumaEditada > totalConfigurado;
    const etiquetaPuntajeTotal = esAleatorio
        ? publicada
            ? 'Puntaje máximo total'
            : 'Puntaje máximo garantizado'
        : 'Suma de puntajes';
    const valorPuntajeTotal =
        puntajes.disponible && suma !== null
            ? `${formatearPuntos(suma)} pts`
            : puedeEditarPuntajes
                ? 'Completa los puntajes'
                : puntajes.motivo === 'sin_instantanea'
                    ? 'Sin instantánea'
                    : puntajes.motivo === 'instantanea_invalida'
                        ? 'Instantánea inválida'
                        : 'No se puede garantizar';
    const valorTotalConfigurado =
        totalConfigurado === null
            ? 'Sin configurar'
            : `${formatearPuntos(totalConfigurado)} pts`;
    async function publicar() {
        setError('');
        setProblemas([]);
        setPublicando(true);

        try {
            await evaluacionesService.publicar(examenId);
            router.push(ROUTES.docente.evaluaciones);
        } catch (e) {
            setProblemas(problemasDeError(e));
            setError(
                mensajeDeError(
                    e,
                    'No se pudo publicar la evaluación. Inténtalo de nuevo.',
                ),
            );
            setPublicando(false);
        }
    }

    async function publicarRespuestas() {
        setErrorRespuestas('');
        setPublicandoRespuestas(true);

        try {
            const resultado =
                await evaluacionesService.publicarRespuestas(examenId);
            setRespuestasPublicadasEn(resultado.resultados_publicados_en);
        } catch (e) {
            setErrorRespuestas(
                mensajeDeError(
                    e,
                    'No se pudieron publicar las respuestas. Inténtalo de nuevo.',
                ),
            );
        } finally {
            setPublicandoRespuestas(false);
        }
    }

    async function guardarPuntajes() {
        if (!puedeGuardarPuntajes) return;

        let datosPuntajes: Parameters<typeof evaluacionesService.guardarPuntajes>[1];

        if (esAleatorio) {
            const listaTemas: PuntajeTemaSeleccion[] = puntajes.temas.map(
                (tema, indice) => ({
                    tema_id: tema.tema_id,
                    puntaje: valoresPuntajeTema[indice] as number,
                }),
            );

            datosPuntajes = { puntajes_temas: listaTemas };
        } else {
            const lista: PuntajePreguntaSeleccion[] = puntajes.preguntas.map(
                (pregunta, indice) => ({
                    pregunta_id: pregunta.pregunta_id,
                    puntaje: valoresPuntaje[indice] as number,
                }),
            );

            datosPuntajes = { puntajes: lista };
        }

        setErrorPuntajes('');
        setMensajePuntajes('');
        setGuardandoPuntajes(true);

        try {
            await evaluacionesService.guardarPuntajes(examenId, datosPuntajes);
            const actualizado = await evaluacionesService.getResumen(examenId);
            setDatos(actualizado);
            setTextosPuntaje(textosDePuntajes(actualizado.puntajes.preguntas));
            setTextosPuntajeTema(
                textosDePuntajesTemas(actualizado.puntajes.temas),
            );
            setMensajePuntajes('Puntajes guardados.');
        } catch (e) {
            setErrorPuntajes(
                mensajeDeError(
                    e,
                    'No se pudieron guardar los puntajes. Inténtalo de nuevo.',
                ),
            );
        } finally {
            setGuardandoPuntajes(false);
        }
    }

    return (
        <section className="space-y-5">
            <header>
                <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Resumen de la evaluación
                    </h2>
                    {publicada && <Badge tono="blue">Publicada</Badge>}
                </div>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Revisa toda la información antes de guardar o habilitar.
                </p>
            </header>

            {problemas.length > 0 && (
                <div
                    role="alert"
                    className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-100"
                >
                    <p className="font-semibold">No se pudo publicar la evaluación.</p>

                    <ul className="mt-2 space-y-1.5">
                        {problemas.map((problema) => {
                            const ruta = RUTA_PASO[problema.paso];

                            return (
                                <li
                                    key={`${problema.paso}-${problema.mensaje}`}
                                    className="flex flex-wrap items-baseline gap-2"
                                >
                                    <span>{problema.mensaje}</span>
                                    {ruta && (
                                        <Link
                                            href={ruta(examenId)}
                                            className="font-medium text-blue-700 dark:text-blue-300 underline"
                                        >
                                            Ir al paso {problema.paso}
                                        </Link>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}

            {error && problemas.length === 0 && (
                <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                    {error}
                </p>
            )}

            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 @min-[900px]:grid-cols-[minmax(0,1fr)_20rem]">
                <div className="min-w-0 space-y-4">
                    <SeccionConfiguracion
                        numero={1}
                        titulo="Información"
                        accion={
                            !publicada && (
                                <EnlaceEditar
                                    href={ROUTES.docente.evaluacionEditar(examenId)}
                                />
                            )
                        }
                    >
                        <dl>
                            <FilaResumen
                                etiqueta="Nombre"
                                valor={datos.titulo ?? 'Sin título'}
                            />
                            <FilaResumen
                                etiqueta="Materia"
                                valor={datos.materia?.nombre ?? '—'}
                            />
                            <FilaResumen
                                etiqueta="Periodo"
                                valor={datos.semestre.gestion}
                            />
                            <FilaResumen
                                etiqueta="Paralelos"
                                valor={
                                    datos.paralelos.length > 0
                                        ? datos.paralelos
                                            .map((paralelo) => paralelo.nombre_paralelo)
                                            .join(', ')
                                        : '—'
                                }
                            />
                        </dl>
                    </SeccionConfiguracion>

                    <SeccionConfiguracion
                        numero={2}
                        titulo="Preguntas"
                        accion={
                            !publicada && (
                                <EnlaceEditar
                                    href={ROUTES.docente.evaluacionPreguntas(examenId)}
                                />
                            )
                        }
                    >
                        <dl>
                            <FilaResumen
                                etiqueta="Modo de selección"
                                valor={
                                    datos.modo_seleccion === 'manual'
                                        ? 'Manual'
                                        : 'Aleatorio'
                                }
                            />
                            <FilaResumen
                                etiqueta="Cantidad de preguntas"
                                valor={`${datos.total_preguntas} ${datos.total_preguntas === 1
                                        ? 'pregunta'
                                        : 'preguntas'
                                    }`}
                            />
                            <FilaResumen
                                etiqueta={etiquetaPuntajeTotal}
                                valor={valorPuntajeTotal}
                            />
                            <FilaResumen
                                etiqueta="Puntaje total configurado"
                                valor={valorTotalConfigurado}
                            />
                            {coincideTotal !== null && (
                                <FilaResumen
                                    etiqueta="Coincidencia"
                                    valor={
                                        <span
                                            className={
                                                coincideTotal
                                                    ? 'text-emerald-700 dark:text-emerald-300'
                                                    : 'text-red-600 dark:text-red-400'
                                            }
                                        >
                                            {coincideTotal
                                                ? 'La suma coincide'
                                                : 'La suma no coincide'}
                                        </span>
                                    }
                                />
                            )}
                            {puntajes.preguntas_sin_puntaje.length > 0 && (
                                <FilaResumen
                                    etiqueta="Preguntas sin puntaje"
                                    valor={`${puntajes.preguntas_sin_puntaje.length} ${puntajes.preguntas_sin_puntaje.length === 1
                                            ? 'pregunta'
                                            : 'preguntas'
                                        }`}
                                />
                            )}
                        </dl>
                    </SeccionConfiguracion>

                    <SeccionConfiguracion
                        numero={3}
                        titulo="Configuración"
                        accion={
                            !publicada && (
                                <EnlaceEditar
                                    href={ROUTES.docente.evaluacionConfiguracion(
                                        examenId,
                                    )}
                                />
                            )
                        }
                    >
                        <dl>
                            <FilaResumen
                                etiqueta="Orden"
                                valor={
                                    datos.orden_preguntas === 'definido'
                                        ? 'Definido'
                                        : 'Aleatorio'
                                }
                            />
                            <FilaResumen
                                etiqueta="Duración"
                                valor={
                                    datos.duracion_min === null
                                        ? '—'
                                        : formatearDuracion(datos.duracion_min)
                                }
                            />
                            <FilaResumen
                                etiqueta="Disponibilidad"
                                valor={`${formatearFechaHora(
                                    datos.disponible_desde,
                                )} → ${formatearFechaHora(datos.disponible_hasta)}`}
                            />
                            <FilaResumen
                                etiqueta="Resultados"
                                valor={
                                    datos.modo_entrega_nota === 'al_publicar'
                                        ? 'Después de revisión docente'
                                        : 'Automática cuando corresponda'
                                }
                            />
                            {publicada && (
                                <FilaResumen
                                    etiqueta="Respuestas correctas"
                                    valor={
                                        respuestasPublicadas
                                            ? `Publicadas el ${formatearFechaHora(
                                                respuestasPublicadasEn,
                                            )}`
                                            : 'Aún no publicadas'
                                    }
                                />
                            )}
                        </dl>
                    </SeccionConfiguracion>

                    <SeccionConfiguracion
                        numero={4}
                        titulo="Asignación"
                        accion={
                            !publicada && (
                                <EnlaceEditar
                                    href={ROUTES.docente.evaluacionAsignacion(
                                        examenId,
                                    )}
                                />
                            )
                        }
                    >
                        <dl>
                            <FilaResumen
                                etiqueta="Modalidad"
                                valor={
                                    datos.modo_asignacion === 'paralelos'
                                        ? 'Paralelos completos'
                                        : 'Estudiantes específicos'
                                }
                            />
                            <FilaResumen
                                etiqueta="Estudiantes asignados"
                                valor={`${datos.total_estudiantes} ${datos.total_estudiantes === 1
                                        ? 'estudiante'
                                        : 'estudiantes'
                                    }`}
                            />
                        </dl>
                    </SeccionConfiguracion>
                </div>

                <aside className="min-w-0 space-y-4">
                    {datos.modo_seleccion === 'aleatorio' && (
                        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-4 shadow-sm">
                            <div className="flex items-center justify-between gap-2">
                                <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                                    Criterios aleatorios
                                </h3>
                                <span className="flex size-6 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white tabular-nums">
                                    {totalCriterios}
                                </span>
                            </div>

                            {datos.criterios.length === 0 ? (
                                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                                    Sin criterios definidos.
                                </p>
                            ) : (
                                <ul className="mt-3 space-y-2">
                                    {datos.criterios.map((criterio) => (
                                        <li
                                            key={criterio.tema_id}
                                            className="flex items-baseline justify-between gap-2 text-sm"
                                        >
                                            <span className="min-w-0 truncate text-slate-800 dark:text-slate-100">
                                                {criterio.nombre_tema}
                                            </span>
                                            <span className="text-xs whitespace-nowrap text-blue-700 dark:text-blue-300 tabular-nums">
                                                {criterio.dificultad
                                                    ? `${ETIQUETAS_DIFICULTAD[criterio.dificultad]} · `
                                                    : ''}
                                                {criterio.cantidad} al azar
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>
                    )}


                    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-4 shadow-sm">
                        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                            Distribución de puntajes
                        </h3>

                        {puntajes.temas.length === 0 ? (
                            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                                {puntajes.motivo === 'sin_instantanea'
                                    ? 'No hay datos definitivos de la instantánea.'
                                    : 'No hay preguntas seleccionadas.'}
                            </p>
                        ) : (
                            <>
                                <ul className="mt-3 space-y-2">
                                    {puntajes.temas.map((tema) => (
                                        <li
                                            key={tema.tema_id}
                                            className="flex items-baseline justify-between gap-2 text-sm"
                                        >
                                            <span className="min-w-0 truncate text-slate-800 dark:text-slate-100">
                                                {tema.nombre_tema}
                                            </span>
                                            <span className="text-xs whitespace-nowrap text-blue-700 dark:text-blue-300 tabular-nums">
                                                {esAleatorio
                                                    ? `${tema.cantidad_seleccionada} de ${tema.cantidad_candidatas} preguntas`
                                                    : `${tema.cantidad_seleccionada} ${tema.cantidad_seleccionada === 1
                                                        ? 'pregunta'
                                                        : 'preguntas'
                                                    }`}
                                                {' · '}
                                                {tema.puntaje_maximo !== null &&
                                                tema.garantizado
                                                    ? `${formatearPuntos(tema.puntaje_maximo)} pts`
                                                    : 'Sin garantía'}
                                            </span>
                                        </li>
                                    ))}
                                </ul>

                                <p className="mt-3 border-t border-slate-100 dark:border-slate-800 pt-3 text-xs text-slate-500 dark:text-slate-400">
                                    {etiquetaPuntajeTotal}:{' '}
                                    <strong className="text-slate-800 dark:text-slate-100">
                                        {valorPuntajeTotal}
                                    </strong>
                                </p>
                            </>
                        )}
                    </section>

                    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-4 shadow-sm">
                        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                            Puntaje por pregunta
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {esAleatorio
                                ? puedeEditarAleatorio
                                    ? `Ajusta cuánto vale cada pregunta. Al cambiar una, se actualiza el valor de todas las preguntas de su tema; la suma de los temas debe ser ${formatearPuntos(totalConfigurado ?? 0)} pts.`
                                    : 'Puntaje uniforme de cada pregunta por tema.'
                                : puedeEditarManual
                                    ? `Ajusta el puntaje de cada pregunta. La suma debe ser ${formatearPuntos(totalConfigurado ?? 0)} pts.`
                                    : 'Puntaje asignado a cada pregunta seleccionada.'}
                        </p>

                        {esAleatorio && puedeEditarAleatorio ? (
                            <div className="mt-3 max-h-60 space-y-2 overflow-y-auto">
                                {puntajes.temas.map((tema, indice) => {
                                    const valor = valoresPuntajeTema[indice];
                                    const invalido = valor === null;
                                    const idError = `puntaje-tema-resumen-${tema.tema_id}-error`;
                                    const totalTema = invalido
                                        ? null
                                        : totalDelTema(
                                            valor,
                                            tema.cantidad_seleccionada,
                                        );
                                    const preguntasDelTema = puntajes.preguntas.filter(
                                        (pregunta) =>
                                            pregunta.tema_id === tema.tema_id,
                                    );

                                    return (
                                        <div
                                            key={tema.tema_id}
                                            className="rounded-lg border border-slate-100 dark:border-slate-800 p-3"
                                        >
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="min-w-0">
                                                    <span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                                                        {tema.nombre_tema}
                                                    </span>
                                                    <span className="block text-[10px] text-slate-400">
                                                        {tema.cantidad_seleccionada}{' '}
                                                        {tema.cantidad_seleccionada === 1
                                                            ? 'pregunta'
                                                            : 'preguntas'}{' '}
                                                        por estudiante
                                                    </span>
                                                </span>

                                                <span className="shrink-0 text-[10px] text-slate-400 tabular-nums">
                                                    Total del tema:{' '}
                                                    {formatearPuntos(totalTema ?? 0)} pts
                                                </span>
                                            </div>

                                            <ul className="mt-2 space-y-2">
                                                {(preguntasDelTema.length > 0
                                                    ? preguntasDelTema
                                                    : [null]
                                                ).map((pregunta, indicePregunta) => (
                                                    <li
                                                        key={
                                                            pregunta?.pregunta_id ??
                                                            `tema-${tema.tema_id}`
                                                        }
                                                        className="flex items-center justify-between gap-3 text-sm"
                                                    >
                                                        <span className="min-w-0 truncate text-slate-700 dark:text-slate-300">
                                                            {pregunta
                                                                ? pregunta.enunciado ??
                                                                  `Pregunta #${pregunta.pregunta_id}`
                                                                : 'Puntaje uniforme del tema'}
                                                        </span>

                                                        <div className="flex shrink-0 items-center gap-1.5">
                                                            <input
                                                                aria-label={
                                                                    pregunta
                                                                        ? `Puntaje de la pregunta ${indicePregunta + 1} de ${tema.nombre_tema}`
                                                                        : `Puntaje de cada pregunta de ${tema.nombre_tema}`
                                                                }
                                                                type="text"
                                                                inputMode="decimal"
                                                                value={
                                                                    textosPuntajeTema[
                                                                        tema.tema_id
                                                                    ] ?? ''
                                                                }
                                                                onChange={(event) => {
                                                                    setMensajePuntajes('');
                                                                    setErrorPuntajes('');
                                                                    setTextosPuntajeTema(
                                                                        (actual) => ({
                                                                            ...actual,
                                                                            [tema.tema_id]:
                                                                                event.target
                                                                                    .value,
                                                                        }),
                                                                    );
                                                                }}
                                                                aria-invalid={invalido}
                                                                aria-describedby={
                                                                    invalido
                                                                        ? idError
                                                                        : undefined
                                                                }
                                                                className={cn(
                                                                    'h-7 w-20 rounded-md border bg-card px-1.5 text-right text-xs text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600',
                                                                    invalido
                                                                        ? 'border-red-400'
                                                                        : 'border-slate-200 dark:border-slate-800',
                                                                )}
                                                            />
                                                            <span className="text-[10px] text-slate-400">
                                                                pts
                                                            </span>
                                                        </div>
                                                    </li>
                                                ))}
                                            </ul>

                                            {preguntasDelTema.length > 0 && (
                                                <p className="mt-1.5 text-[10px] text-slate-400">
                                                    Todas las preguntas de este tema
                                                    comparten el puntaje para conservar
                                                    el total.
                                                </p>
                                            )}

                                            {invalido && (
                                                <p
                                                    id={idError}
                                                    className="mt-1 text-[10px] text-red-600 dark:text-red-400"
                                                >
                                                    Puntaje inválido: debe ser mayor que
                                                    cero y tener como máximo 6 decimales.
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        ) : puntajes.preguntas.length === 0 ? (
                            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                                No hay detalle de preguntas disponible.
                            </p>
                        ) : (
                            <>
                                <ul className="mt-3 max-h-60 space-y-2 overflow-y-auto">
                                    {puntajes.preguntas.map((pregunta, indice) => {
                                        const valor = valoresPuntaje[indice];
                                        const invalido =
                                            puedeEditarManual && valor === null;
                                        const idError = `puntaje-resumen-${pregunta.pregunta_id}-error`;

                                        return (
                                            <li
                                                key={pregunta.pregunta_id}
                                                className="flex items-center justify-between gap-3 text-sm"
                                            >
                                                <span className="min-w-0 truncate text-slate-800 dark:text-slate-100">
                                                    {pregunta.enunciado ??
                                                        `Pregunta #${pregunta.pregunta_id}`}
                                                </span>

                                                {puedeEditarManual ? (
                                                    <div className="shrink-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <input
                                                                aria-label={`Puntaje de la pregunta ${indice + 1}`}
                                                                type="text"
                                                                inputMode="decimal"
                                                                value={
                                                                    textosPuntaje[
                                                                        pregunta
                                                                            .pregunta_id
                                                                    ] ?? ''
                                                                }
                                                                onChange={(event) => {
                                                                    setMensajePuntajes('');
                                                                    setErrorPuntajes('');
                                                                    setTextosPuntaje(
                                                                        (actual) => ({
                                                                            ...actual,
                                                                            [pregunta.pregunta_id]:
                                                                                event.target
                                                                                    .value,
                                                                        }),
                                                                    );
                                                                }}
                                                                aria-invalid={invalido}
                                                                aria-describedby={
                                                                    invalido
                                                                        ? idError
                                                                        : undefined
                                                                }
                                                                className={cn(
                                                                    'h-7 w-16 rounded-md border bg-card px-1.5 text-right text-xs text-slate-900 dark:text-slate-100 tabular-nums focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600',
                                                                    invalido
                                                                        ? 'border-red-400'
                                                                        : 'border-slate-200 dark:border-slate-800',
                                                                )}
                                                            />
                                                            <span className="text-[10px] text-slate-400">
                                                                pts
                                                            </span>
                                                        </div>
                                                        {invalido && (
                                                            <p
                                                                id={idError}
                                                                className="mt-1 max-w-[12rem] text-right text-[10px] text-red-600 dark:text-red-400"
                                                            >
                                                                Puntaje inválido: debe ser
                                                                mayor que cero y tener
                                                                como máximo 2 decimales.
                                                            </p>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="shrink-0 text-xs whitespace-nowrap text-blue-700 dark:text-blue-300 tabular-nums">
                                                        {pregunta.puntaje_maximo === null
                                                            ? 'Sin puntaje'
                                                            : `${formatearPuntos(pregunta.puntaje_maximo)} pts`}
                                                    </span>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </>
                        )}

                        {puedeEditarPuntajes && (
                            <div className="mt-3 space-y-1 border-t border-slate-100 dark:border-slate-800 pt-3 text-[11px] text-slate-500 dark:text-slate-400">
                                <p>
                                    Suma actual:{' '}
                                    <span
                                        className={cn(
                                            'font-medium tabular-nums',
                                            coincideEditado
                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                : 'text-slate-700 dark:text-slate-300',
                                        )}
                                    >
                                        {sumaEditada === null
                                            ? '—'
                                            : `${formatearPuntos(sumaEditada)} pts`}
                                    </span>{' '}
                                    /{' '}
                                    {formatearPuntos(totalConfigurado ?? 0)}{' '}
                                    pts
                                </p>

                                {!valoresEditadosValidos ? (
                                    <p
                                        role="alert"
                                        className="font-medium text-red-600 dark:text-red-400"
                                    >
                                        Corrige los puntajes marcados antes de
                                        guardar.
                                    </p>
                                ) : coincideEditado ? (
                                    <p
                                        role="status"
                                        className="font-medium text-emerald-600 dark:text-emerald-400"
                                    >
                                        La suma coincide con el puntaje total
                                        configurado.
                                    </p>
                                ) : faltanPuntos ? (
                                    <p
                                        role="status"
                                        className="text-amber-600 dark:text-amber-400"
                                    >
                                        {(() => {
                                            const faltante =
                                                (totalConfigurado ?? 0) -
                                                (sumaEditada ?? 0);

                                            return faltante === 1
                                                ? 'Falta 1 punto para llegar al total configurado.'
                                                : `Faltan ${formatearPuntos(faltante)} puntos para llegar al total configurado.`;
                                        })()}
                                    </p>
                                ) : sobranPuntos ? (
                                    <p
                                        role="alert"
                                        className="font-medium text-red-600 dark:text-red-400"
                                    >
                                        {`La suma de los puntajes (${formatearPuntos(sumaEditada ?? 0)}) supera el puntaje total configurado (${formatearPuntos(totalConfigurado ?? 0)}).`}
                                    </p>
                                ) : null}

                                <button
                                    type="button"
                                    onClick={guardarPuntajes}
                                    disabled={!puedeGuardarPuntajes}
                                    className={`${BOTON_PRIMARIO} mt-2 w-full`}
                                >
                                    {guardandoPuntajes
                                        ? 'Guardando...'
                                        : 'Guardar puntajes'}
                                </button>

                                {!hayCambios && !mensajePuntajes && (
                                    <p className="text-slate-400">
                                        Modifica algún puntaje para guardar
                                        cambios.
                                    </p>
                                )}

                                {mensajePuntajes && (
                                    <p
                                        role="status"
                                        className="font-medium text-emerald-600 dark:text-emerald-400"
                                    >
                                        {mensajePuntajes}
                                    </p>
                                )}

                                {errorPuntajes && (
                                    <p
                                        role="alert"
                                        className="font-medium text-red-600 dark:text-red-400"
                                    >
                                        {errorPuntajes}
                                    </p>
                                )}
                            </div>
                        )}
                    </section>

                    {!puntajes.disponible && (
                        <section
                            className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-amber-900 dark:text-amber-100"
                            role="alert"
                        >
                            <h3 className="text-xs font-semibold tracking-wider uppercase">
                                {puntajes.motivo === 'sin_instantanea'
                                    ? 'Sin instantánea'
                                    : 'No se puede garantizar el puntaje'}
                            </h3>
                            {puntajes.detalle && (
                                <p className="mt-2 text-xs">{puntajes.detalle}</p>
                            )}
                            {puntajes.temas.some((tema) => !tema.garantizado) && (
                                <ul className="mt-3 space-y-2">
                                    {puntajes.temas
                                        .filter((tema) => !tema.garantizado)
                                        .map((tema) => (
                                            <li
                                                key={tema.tema_id}
                                                className="rounded-lg bg-white/70 px-2.5 py-2 text-xs"
                                            >
                                                <span className="block font-medium text-slate-800 dark:text-slate-100">
                                                    {tema.nombre_tema}
                                                </span>
                                                {tema.detalle && (
                                                    <span className="mt-1 block text-amber-800 dark:text-amber-100">
                                                        {tema.detalle}
                                                    </span>
                                                )}
                                            </li>
                                        ))}
                                </ul>
                            )}
                        </section>
                    )}

                    {puntajes.preguntas_sin_puntaje.length > 0 && (
                        <section
                            className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 text-amber-900 dark:text-amber-100"
                            role="alert"
                        >
                            <h3 className="text-xs font-semibold tracking-wider uppercase">
                                Preguntas sin puntaje válido
                            </h3>
                            <p className="mt-2 text-xs">
                                Corrige su puntaje antes de publicar. La
                                distribución no incluye estos puntos.
                            </p>
                            <ul className="mt-3 space-y-2">
                                {puntajes.preguntas_sin_puntaje.map((pregunta) => (
                                    <li
                                        key={pregunta.pregunta_id}
                                        className="rounded-lg bg-white/70 px-2.5 py-2 text-xs"
                                    >
                                        <span className="line-clamp-2 block text-slate-800 dark:text-slate-100">
                                            {pregunta.enunciado}
                                        </span>
                                        <span className="mt-1 block text-amber-800 dark:text-amber-100">
                                            {MOTIVO_SIN_PUNTAJE[pregunta.motivo] ??
                                                'El puntaje no es válido.'}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </section>
                    )}


                    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-4 shadow-sm">
                        <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                            Estudiantes asignados
                        </h3>

                        {datos.estudiantes_asignados.length === 0 ? (
                            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                                Ningún estudiante asignado.
                            </p>
                        ) : (
                            <>
                                <ul className="mt-3 flex flex-wrap gap-1.5">
                                    {estudiantesVisibles.map((estudiante) => (
                                        <li
                                            key={estudiante.estudiante_id}
                                            className="rounded-md bg-slate-100 dark:bg-slate-900/50 px-2 py-1 text-xs text-slate-700 dark:text-slate-300"
                                        >
                                            {estudiante.nombre_completo}
                                        </li>
                                    ))}
                                </ul>

                                {datos.estudiantes_asignados.length > MAX_CHIPS && (
                                    <button
                                        type="button"
                                        onClick={() => setMostrarTodos((actual) => !actual)}
                                        aria-expanded={mostrarTodos}
                                        className="mt-3 text-xs font-medium text-blue-700 dark:text-blue-300 hover:underline focus-visible:outline-2 focus-visible:outline-blue-600"
                                    >
                                        {mostrarTodos
                                            ? 'Ver menos'
                                            : `Ver todos (+${datos.estudiantes_asignados.length - MAX_CHIPS} más)`}
                                    </button>
                                )}
                            </>
                        )}
                    </section>


                    {publicada && (
                        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-card p-4 shadow-sm">
                            <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                                Respuestas correctas
                            </h3>

                            {respuestasPublicadas ? (
                                <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                                    Los estudiantes ya pueden consultar las
                                    respuestas y explicaciones. Publicadas el{' '}
                                    {formatearFechaHora(respuestasPublicadasEn)}.
                                </p>
                            ) : (
                                <>
                                    <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                                        Los estudiantes no verán las respuestas
                                        ni las explicaciones hasta que las
                                        publiques.
                                    </p>

                                    <button
                                        type="button"
                                        onClick={publicarRespuestas}
                                        disabled={publicandoRespuestas}
                                        className={`${BOTON_PRIMARIO} mt-3 w-full`}
                                    >
                                        {publicandoRespuestas
                                            ? 'Publicando...'
                                            : 'Publicar respuestas'}
                                    </button>
                                </>
                            )}

                            {errorRespuestas && (
                                <p
                                    className="mt-2 text-xs text-red-600 dark:text-red-400"
                                    role="alert"
                                >
                                    {errorRespuestas}
                                </p>
                            )}
                        </section>
                    )}
                </aside>
            </div>

            <footer className="flex flex-wrap items-center justify-between gap-3">
                {!publicada && (
                    <LinkButton
                        href={ROUTES.docente.evaluacionAsignacion(examenId)}
                    >
                        ← Anterior
                    </LinkButton>
                )}

                <div className="ml-auto flex flex-wrap gap-2">
                    {publicada ? (
                        <LinkButton
                            href={ROUTES.docente.evaluaciones}
                            variante="primaria"
                        >
                            Volver a Mis evaluaciones
                        </LinkButton>
                    ) : (
                        <>
                            <button
                                type="button"
                                onClick={() => router.push(ROUTES.docente.evaluaciones)}
                                className={BOTON_SECUNDARIO}
                            >
                                Guardar borrador
                            </button>

                            <button
                                type="button"
                                onClick={publicar}
                                disabled={publicando}
                                className={BOTON_PRIMARIO}
                            >
                                {publicando ? 'Publicando...' : 'Publicar / Habilitar'}
                            </button>
                        </>
                    )}
                </div>
            </footer>
        </section>
    );
}

export default function ResumenPublicacion({ examenId }: { examenId: number }) {
    const [datos, setDatos] = useState<ResumenEvaluacion | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let vigente = true;

        evaluacionesService
            .getResumen(examenId)
            .then((respuesta) => {
                if (vigente) setDatos(respuesta);
            })
            .catch((e) => {
                if (vigente) {
                    setError(
                        mensajeDeError(
                            e,
                            'No se pudo cargar el resumen de la evaluación.',
                        ),
                    );
                }
            })
            .finally(() => {
                if (vigente) setCargando(false);
            });

        return () => {
            vigente = false;
        };
    }, [examenId]);

    if (cargando) {
        return (
            <p className="text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
                Cargando resumen...
            </p>
        );
    }

    if (error || !datos) {
        return (
            <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {error || 'No se pudo cargar el resumen de la evaluación.'}
            </p>
        );
    }

    return <Contenido datos={datos} />;
}




