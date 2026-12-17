'use client';

import { useEffect, useImperativeHandle, useMemo, useState, type Ref } from 'react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card, CardHeader } from '@/components/ui/Card';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

import { nota } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type {
    AlcanceCriterioPresencial,
    AsignacionPresencial,
    DatosAsignacionesPresenciales,
    DetalleEvaluacionGrupal,
    DistribucionPresencial,
    GuardadoPaso,
    GuardarSeleccionPresencial,
    ListadoEquipos,
    ModoSeleccionPresencial,
    PreguntaBancoPresencial,
    SeleccionPresencial as DatosSeleccionPresencial,
    SnapshotPreguntaPresencial,
} from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    ref?: Ref<GuardadoPaso>;
    onFormatoPresencial: (activo: boolean) => void;
}

interface CriterioBorrador {
    alcance: AlcanceCriterioPresencial;
    tema_id: string;
    dificultad: string;
    cantidad: string;
    puntaje: string;
}

interface ConfiguracionBorrador {
    distribucion: DistribucionPresencial;
    modo_seleccion: ModoSeleccionPresencial;
    criterios: CriterioBorrador[];
}

interface DatosReparto extends DatosAsignacionesPresenciales {
    equipos: Awaited<ReturnType<typeof servicio.equipos>>;
}

const DIFICULTADES = [
    { valor: '', etiqueta: 'Cualquier dificultad' },
    { valor: 'facil', etiqueta: 'Fácil' },
    { valor: 'media', etiqueta: 'Media' },
    { valor: 'dificil', etiqueta: 'Difícil' },
];

function criteriosIniciales(distribucion: DistribucionPresencial, temaId = ''): CriterioBorrador[] {
    const alcance: AlcanceCriterioPresencial = distribucion === 'individual' ? 'individual' : 'compartida';
    const primerCriterio = { alcance, tema_id: temaId, dificultad: '', cantidad: '1', puntaje: '' };
    if (distribucion !== 'mixta') return [primerCriterio];
    return [
        primerCriterio,
        { ...primerCriterio, alcance: 'individual' },
    ];
}

function desdeRespuesta(datos: DatosSeleccionPresencial): ConfiguracionBorrador {
    const distribucion = datos.distribucion ?? 'compartida';
    return {
        distribucion,
        modo_seleccion: datos.modo_seleccion ?? 'aleatorio',
        criterios: datos.criterios.length > 0
            ? datos.criterios.map((criterio) => ({
                alcance: criterio.alcance,
                tema_id: String(criterio.tema_id),
                dificultad: criterio.dificultad ?? '',
                cantidad: String(criterio.cantidad),
                puntaje: criterio.puntaje ?? '',
            }))
            : criteriosIniciales(distribucion, datos.temas[0] ? String(datos.temas[0].tema_id) : ''),
    };
}

function puntajeDeCriterio(valor: string): number | null {
    if (!valor.trim()) return null;
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : Number.NaN;
}

function dificultadEtiqueta(valor: string | null | undefined): string {
    if (!valor) return 'Sin clasificar';
    return DIFICULTADES.find((opcion) => opcion.valor === valor)?.etiqueta ?? 'Sin clasificar';
}

function preguntasAsignadasPorEquipo(asignaciones: AsignacionPresencial[]) {
    const grupos = new Map<number, AsignacionPresencial[]>();
    for (const asignacion of asignaciones) {
        grupos.set(asignacion.equipo_grupal_id, [
            ...(grupos.get(asignacion.equipo_grupal_id) ?? []),
            asignacion,
        ]);
    }
    return grupos;
}

export default function SeleccionPresencial({
    evaluacion,
    ref,
    onFormatoPresencial,
}: Props) {
    const { ocupado, ejecutar } = useAccion();
    const { datos: cargada, cargando, error, recargar } = useCargaPanel(
        () => servicio.obtenerSeleccion(evaluacion.id),
        'No se pudo cargar la selección presencial',
        evaluacion.id,
    );
    const [seleccionLocal, setSeleccionLocal] = useState<{ id: number; datos: DatosSeleccionPresencial } | null>(null);
    const seleccion = seleccionLocal?.id === evaluacion.id ? seleccionLocal.datos : cargada;
    const [borrador, setBorrador] = useState<{
        id: number;
        configuracion: ConfiguracionBorrador;
        preguntas: number[];
    } | null>(null);
    const [busqueda, setBusqueda] = useState('');
    const [temaFiltro, setTemaFiltro] = useState('todos');
    const [errorLocal, setErrorLocal] = useState('');
    const [configurarPresencial, setConfigurarPresencial] = useState(false);
    const configuracion = borrador?.id === evaluacion.id
        ? borrador.configuracion
        : seleccion
            ? desdeRespuesta(seleccion)
            : null;
    const preguntasElegidas = borrador?.id === evaluacion.id
        ? borrador.preguntas
        : seleccion?.preguntas ?? [];
    const editando = seleccion?.formato === 'presencial' || configurarPresencial;
    const esBorrador = evaluacion.estado === 'borrador';
    const soloLectura = !esBorrador || Boolean(seleccion?.iniciado);

    useEffect(() => {
        if (seleccion?.formato === 'presencial') onFormatoPresencial(true);
    }, [onFormatoPresencial, seleccion?.formato]);

    const actualizarConfiguracion = (actualizar: (actual: ConfiguracionBorrador) => ConfiguracionBorrador) => {
        if (!seleccion) return;
        setBorrador((actual) => {
            const base = actual?.id === evaluacion.id
                ? actual
                : {
                    id: evaluacion.id,
                    configuracion: desdeRespuesta(seleccion),
                    preguntas: seleccion.preguntas,
                };
            return { ...base, configuracion: actualizar(base.configuracion) };
        });
    };

    const actualizarPreguntas = (actualizar: (actuales: number[]) => number[]) => {
        if (!seleccion) return;
        setBorrador((actual) => {
            const base = actual?.id === evaluacion.id
                ? actual
                : {
                    id: evaluacion.id,
                    configuracion: desdeRespuesta(seleccion),
                    preguntas: seleccion.preguntas,
                };
            return { ...base, preguntas: actualizar(base.preguntas) };
        });
    };

    const claveReparto = `${evaluacion.id}:${seleccion?.formato ?? 'cargando'}:${evaluacion.estado}`;
    const { datos: reparto, cargando: cargandoReparto, error: errorReparto, recargar: recargarReparto } =
        useCargaPanel<DatosReparto | null>(
            async () => {
                if (seleccion?.formato !== 'presencial' || evaluacion.estado !== 'publicada') return null;
                const [asignaciones, equipos] = await Promise.all([
                    servicio.asignaciones(evaluacion.id),
                    servicio.equipos(evaluacion.id),
                ]);
                return { ...asignaciones, equipos };
            },
            'No se pudo cargar el reparto del examen',
            claveReparto,
        );
    const { datos: equiposConfiguracion, cargando: cargandoEquipos, error: errorEquipos } =
        useCargaPanel<ListadoEquipos | null>(
            () => editando && !soloLectura
                ? servicio.equipos(evaluacion.id)
                : Promise.resolve(null),
            'No se pudo consultar el tamaño de los equipos',
            `${evaluacion.id}:${editando && !soloLectura}`,
        );

    const bancoVisible = useMemo(() => {
        if (!seleccion) return [];
        const texto = busqueda.trim().toLocaleLowerCase();
        return seleccion.banco.filter((pregunta) => {
            const temaOk = temaFiltro === 'todos' || String(pregunta.tema_id) === temaFiltro;
            const textoOk = !texto || pregunta.enunciado.toLocaleLowerCase().includes(texto);
            return temaOk && textoOk;
        });
    }, [busqueda, seleccion, temaFiltro]);

    const disponibilidad = (criterio: CriterioBorrador) => {
        if (!seleccion || !configuracion || !Number.isInteger(Number(criterio.tema_id))) return 0;
        const elegibles = new Set(preguntasElegidas);
        return seleccion.banco.filter((pregunta) =>
            pregunta.tema_id === Number(criterio.tema_id) &&
            (!criterio.dificultad || pregunta.dificultad === criterio.dificultad) &&
            (configuracion.modo_seleccion !== 'manual' || elegibles.has(pregunta.pregunta_id)),
        ).length;
    };
    const listadoEquipos = equiposConfiguracion ?? reparto?.equipos ?? null;
    const integrantesMaximos = listadoEquipos
        ? Math.max(1, ...listadoEquipos.equipos.map((equipo) => equipo.integrantes.length))
        : evaluacion.integrantes_por_equipo;

    const validar = (): GuardarSeleccionPresencial | null => {
        setErrorLocal('');
        if (!configuracion) {
            setErrorLocal('Espera a que termine de cargar la configuración.');
            return null;
        }
        if (soloLectura) {
            setErrorLocal('La evaluación está publicada y la selección ya no se puede modificar.');
            return null;
        }
        if (configuracion.criterios.length === 0 || configuracion.criterios.length > 50) {
            setErrorLocal('Agrega entre 1 y 50 criterios de selección.');
            return null;
        }
        if (configuracion.criterios.some((criterio) =>
            !Number.isInteger(Number(criterio.tema_id)) ||
            Number(criterio.tema_id) < 1 ||
            !Number.isInteger(Number(criterio.cantidad)) ||
            Number(criterio.cantidad) < 1 ||
            Number(criterio.cantidad) > 50
        )) {
            setErrorLocal('Cada criterio debe tener un tema y una cantidad entera entre 1 y 50.');
            return null;
        }
        if (configuracion.distribucion === 'mixta') {
            const alcances = new Set(configuracion.criterios.map((criterio) => criterio.alcance));
            if (alcances.size !== 2) {
                setErrorLocal('En la distribución mixta, agrega criterios compartidos e individuales.');
                return null;
            }
        }
        const puntajes = configuracion.criterios.map((criterio) => puntajeDeCriterio(criterio.puntaje));
        if (puntajes.some((puntaje) =>
            puntaje !== null &&
            (!Number.isFinite(puntaje) || puntaje < 0.01 || puntaje > 1000 || Number(puntaje.toFixed(2)) !== puntaje)
        )) {
            setErrorLocal('El puntaje debe estar vacío para usar el del banco, o ser un número entre 0,01 y 1000 con hasta 2 decimales.');
            return null;
        }
        if (configuracion.modo_seleccion === 'manual' && preguntasElegidas.length === 0) {
            setErrorLocal('Selecciona al menos una pregunta del banco para continuar en modo manual.');
            return null;
        }

        return {
            distribucion: configuracion.distribucion,
            modo_seleccion: configuracion.modo_seleccion,
            criterios: configuracion.criterios.map((criterio, indice) => ({
                alcance: criterio.alcance,
                tema_id: Number(criterio.tema_id),
                dificultad: criterio.dificultad || null,
                cantidad: Number(criterio.cantidad),
                puntaje: puntajes[indice],
            })),
            preguntas: configuracion.modo_seleccion === 'manual' ? preguntasElegidas : [],
        };
    };

    const guardar = async (): Promise<boolean> => {
        if (!seleccion || !editando) return true;
        const datos = validar();
        if (!datos) return false;
        const guardada = await ejecutar(
            () => servicio.guardarSeleccion(evaluacion.id, datos),
            'No se pudo guardar la selección presencial',
            'Selección presencial guardada.',
        );
        if (!guardada) return false;
        setSeleccionLocal({ id: evaluacion.id, datos: guardada });
        setBorrador(null);
        setConfigurarPresencial(guardada.formato === 'presencial');
        onFormatoPresencial(guardada.formato === 'presencial');
        setErrorLocal('');
        return true;
    };

    useImperativeHandle(ref, () => ({
        guardar,
    }));

    const cambiarDistribucion = (distribucion: DistribucionPresencial) => {
        actualizarConfiguracion((actual) => {
            if (distribucion !== 'mixta') {
                const alcance = distribucion === 'individual' ? 'individual' : 'compartida';
                return {
                    ...actual,
                    distribucion,
                    criterios: actual.criterios.map((criterio) => ({ ...criterio, alcance })),
                };
            }
            const criterios = actual.criterios.map((criterio, indice) => ({
                ...criterio,
                alcance: indice === 0 ? 'compartida' as const : 'individual' as const,
            }));
            return {
                ...actual,
                distribucion,
                criterios: criterios.length > 1
                    ? criterios
                    : [...criterios, { ...criterios[0], alcance: 'individual' }],
            };
        });
    };

    const cambiarCriterio = (indice: number, cambios: Partial<CriterioBorrador>) =>
        actualizarConfiguracion((actual) =>
            ({
                ...actual,
                criterios: actual.criterios.map((criterio, i) => i === indice ? { ...criterio, ...cambios } : criterio),
            }));

    const guardarDeshabilitado = soloLectura || ocupado || !configuracion;

    if (cargando && !seleccion) {
        return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando opciones de examen presencial…</p>;
    }
    if (error && !seleccion) {
        return (
            <Alerta tono="error" titulo="No se pudo cargar la selección presencial" accion={
                <button type="button" className={FORM_SECONDARY} onClick={() => void recargar()}>Reintentar</button>
            }>
                {error}
            </Alerta>
        );
    }
    if (!seleccion || !configuracion) return null;

    if (seleccion.formato !== 'presencial' && !editando) {
        return (
            <Card className="space-y-3 p-4">
                <CardHeader
                    titulo="Examen presencial (en el aula)"
                    descripcion="Es un formato independiente de «Proyecto y preguntas»: no incluye documentos ni tareas."
                />
                <p className="text-sm text-muted-foreground">
                    Configura preguntas del banco por tema y dificultad. Al guardar, esta evaluación pasará a formato presencial; podrás volver a editar la selección mientras siga en borrador.
                </p>
                {!esBorrador && (
                    <Alerta tono="aviso" titulo="Esta evaluación ya está publicada">
                        El formato presencial solo se puede configurar antes de publicar.
                    </Alerta>
                )}
                <button
                    type="button"
                    className={FORM_SECONDARY}
                    disabled={!esBorrador}
                    onClick={() => {
                        setConfigurarPresencial(true);
                        onFormatoPresencial(true);
                    }}
                >
                    Configurar como examen presencial
                </button>
            </Card>
        );
    }

    const listaPorEquipo = reparto ? preguntasAsignadasPorEquipo(reparto.asignaciones) : new Map<number, AsignacionPresencial[]>();
    const equiposPorId = new Map(reparto?.equipos.equipos.map((equipo) => [equipo.id, equipo] as const) ?? []);
    const preguntasPorSnapshot = new Map<number, SnapshotPreguntaPresencial>(
        reparto?.preguntas.map((pregunta) => [pregunta.snapshot_id, pregunta] as const) ?? [],
    );
    const estudiantesPorId = new Map(
        reparto?.equipos.equipos.flatMap((equipo) =>
            equipo.integrantes.map((integrante) => [integrante.estudiante_id, integrante.nombre_completo] as const),
        ) ?? [],
    );

    return (
        <div className="space-y-5">
            <Card className="space-y-4 p-4 sm:p-5">
                <CardHeader
                    titulo="Selección del examen presencial"
                    descripcion="La clasificación de cada pregunta conserva el tema de su banco. La evaluación guarda una selección independiente."
                />
                <Alerta tono={soloLectura ? 'info' : 'aviso'} titulo={soloLectura ? 'Selección publicada' : 'Formato presencial'}>
                    {soloLectura
                        ? 'La selección quedó congelada al publicar. El reparto mostrado se recupera del servidor y no vuelve a sortearse.'
                        : 'Este formato usa exclusivamente preguntas. No cambia la modalidad «Proyecto y preguntas» ni permite documentos o tareas.'}
                </Alerta>

                {errorLocal && <Alerta tono="error" titulo={errorLocal} />}

                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-1 text-sm font-medium">
                        <span>Distribución de preguntas</span>
                        <select
                            className={FORM_INPUT}
                            aria-label="Distribución de preguntas"
                            value={configuracion.distribucion}
                            disabled={soloLectura}
                            onChange={(evento) => cambiarDistribucion(evento.target.value as DistribucionPresencial)}
                        >
                            <option value="compartida">Compartida: una pregunta por equipo</option>
                            <option value="individual">Individual: preguntas para cada integrante</option>
                            <option value="mixta">Mixta: criterios compartidos e individuales</option>
                        </select>
                    </label>
                    <label className="space-y-1 text-sm font-medium">
                        <span>Modo de selección</span>
                        <select
                            className={FORM_INPUT}
                            aria-label="Modo de selección"
                            value={configuracion.modo_seleccion}
                            disabled={soloLectura}
                            onChange={(evento) => actualizarConfiguracion((actual) => ({
                                ...actual,
                                modo_seleccion: evento.target.value as ModoSeleccionPresencial,
                            }))}
                        >
                            <option value="manual">Manual: elegir del banco</option>
                            <option value="aleatorio">Aleatoria según los criterios</option>
                        </select>
                    </label>
                </div>

                <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold">Criterios de selección</h3>
                        <button
                            type="button"
                            className={FORM_SECONDARY}
                            disabled={soloLectura || configuracion.criterios.length >= 50}
                            onClick={() => actualizarConfiguracion((actual) => {
                                const alcance = actual.distribucion === 'individual' ? 'individual' : 'compartida';
                                return {
                                    ...actual,
                                    criterios: [...actual.criterios, {
                                        alcance,
                                        tema_id: seleccion.temas[0] ? String(seleccion.temas[0].tema_id) : '',
                                        dificultad: '',
                                        cantidad: '1',
                                        puntaje: '',
                                    }],
                                };
                            })}
                        >
                            Agregar criterio
                        </button>
                    </div>

                    {configuracion.criterios.map((criterio, indice) => {
                        const disponibles = disponibilidad(criterio);
                        const cantidad = Number(criterio.cantidad) || 0;
                        const preguntasRequeridas = cantidad * (
                            criterio.alcance === 'individual' ? integrantesMaximos : 1
                        );
                        const demandaTexto = criterio.alcance === 'compartida'
                            ? `${cantidad} por equipo`
                            : `${cantidad} por estudiante · hasta ${preguntasRequeridas} en el equipo más grande`;
                        return (
                            <Card key={indice} className="space-y-3 bg-muted/20 p-3">
                                <div className="flex items-center justify-between gap-2">
                                    <h4 className="text-sm font-medium">Criterio {indice + 1}</h4>
                                    {configuracion.criterios.length > 1 && (
                                        <button
                                            type="button"
                                            className={FORM_SECONDARY}
                                            disabled={soloLectura}
                                            onClick={() => actualizarConfiguracion((actual) => ({
                                                ...actual,
                                                criterios: actual.criterios.filter((_, i) => i !== indice),
                                            }))}
                                        >
                                            Quitar
                                        </button>
                                    )}
                                </div>
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                    {configuracion.distribucion === 'mixta' && (
                                        <label className="space-y-1 text-sm">
                                            <span>Quién responde</span>
                                            <select
                                                className={FORM_INPUT}
                                                aria-label={`Alcance del criterio ${indice + 1}`}
                                                value={criterio.alcance}
                                                disabled={soloLectura}
                                                onChange={(evento) => cambiarCriterio(indice, { alcance: evento.target.value as AlcanceCriterioPresencial })}
                                            >
                                                <option value="compartida">Compartida por equipo</option>
                                                <option value="individual">Cada integrante</option>
                                            </select>
                                        </label>
                                    )}
                                    <label className="space-y-1 text-sm">
                                        <span>Tema</span>
                                        <select
                                            className={FORM_INPUT}
                                            aria-label={`Tema del criterio ${indice + 1}`}
                                            value={criterio.tema_id}
                                            disabled={soloLectura}
                                            onChange={(evento) => cambiarCriterio(indice, { tema_id: evento.target.value })}
                                        >
                                            <option value="">Selecciona un tema</option>
                                            {seleccion.temas.map((tema) => (
                                                <option key={tema.tema_id} value={tema.tema_id}>{tema.nombre}</option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="space-y-1 text-sm">
                                        <span>Dificultad</span>
                                        <select
                                            className={FORM_INPUT}
                                            aria-label={`Dificultad del criterio ${indice + 1}`}
                                            value={criterio.dificultad}
                                            disabled={soloLectura}
                                            onChange={(evento) => cambiarCriterio(indice, { dificultad: evento.target.value })}
                                        >
                                            {DIFICULTADES.map((opcion) => (
                                                <option key={opcion.valor || 'todas'} value={opcion.valor}>{opcion.etiqueta}</option>
                                            ))}
                                        </select>
                                    </label>
                                    <label className="space-y-1 text-sm">
                                        <span>Cantidad</span>
                                        <input
                                            className={FORM_INPUT}
                                            type="number"
                                            min={1}
                                            max={50}
                                            step={1}
                                            aria-label={`Cantidad del criterio ${indice + 1}`}
                                            value={criterio.cantidad}
                                            disabled={soloLectura}
                                            onChange={(evento) => cambiarCriterio(indice, { cantidad: evento.target.value })}
                                        />
                                    </label>
                                    <label className="space-y-1 text-sm">
                                        <span>Puntaje por pregunta</span>
                                        <input
                                            className={FORM_INPUT}
                                            type="number"
                                            min={0.01}
                                            max={1000}
                                            step={0.01}
                                            placeholder="Usar el puntaje del banco"
                                            aria-label={`Puntaje del criterio ${indice + 1}`}
                                            value={criterio.puntaje}
                                            disabled={soloLectura}
                                            onChange={(evento) => cambiarCriterio(indice, { puntaje: evento.target.value })}
                                        />
                                    </label>
                                </div>
                                <p className="text-xs text-muted-foreground" role="status">
                                    {disponibles} pregunta(s) disponible(s) para este criterio · {demandaTexto}.
                                    {configuracion.modo_seleccion === 'manual' && ' El conteo considera únicamente las preguntas elegidas.'}
                                </p>
                                {cantidad > 0 && disponibles < preguntasRequeridas && (
                                    <Alerta tono="aviso" titulo="Disponibilidad insuficiente para este criterio">
                                        Solo hay {disponibles} pregunta(s) que coinciden; se requieren hasta {preguntasRequeridas} para el equipo más grande.
                                    </Alerta>
                                )}
                            </Card>
                        );
                    })}
                    <p className="text-xs text-muted-foreground">
                        La disponibilidad es una vista previa por criterio. Al publicar, el servidor valida en conjunto la cantidad, dificultad y tamaño de los equipos.
                    </p>
                    {cargandoEquipos && (
                        <p className="text-xs text-muted-foreground" role="status">
                            Consultando el tamaño actual de los equipos para afinar la disponibilidad individual…
                        </p>
                    )}
                    {errorEquipos && (
                        <Alerta tono="aviso" titulo="No se pudo consultar el tamaño actual de los equipos">
                            La disponibilidad individual se estima usando el máximo configurado de {evaluacion.integrantes_por_equipo} integrantes. El servidor volverá a validar el reparto antes de publicar.
                        </Alerta>
                    )}
                </div>

                {configuracion.modo_seleccion === 'manual' && (
                    <div className="space-y-3 border-t border-border pt-4">
                        <div className="flex flex-wrap items-end gap-3">
                            <label className="min-w-52 flex-1 space-y-1 text-sm font-medium">
                                <span>Buscar en el banco de la materia</span>
                                <input
                                    className={FORM_INPUT}
                                    type="search"
                                    value={busqueda}
                                    disabled={soloLectura}
                                    placeholder="Buscar por enunciado"
                                    onChange={(evento) => setBusqueda(evento.target.value)}
                                />
                            </label>
                            <label className="min-w-48 space-y-1 text-sm font-medium">
                                <span>Filtrar por tema</span>
                                <select
                                    className={FORM_INPUT}
                                    aria-label="Filtrar preguntas por tema"
                                    value={temaFiltro}
                                    disabled={soloLectura}
                                    onChange={(evento) => setTemaFiltro(evento.target.value)}
                                >
                                    <option value="todos">Todos los temas</option>
                                    {seleccion.temas.map((tema) => (
                                        <option key={tema.tema_id} value={tema.tema_id}>{tema.nombre}</option>
                                    ))}
                                </select>
                            </label>
                        </div>
                        <p className="text-sm font-medium" aria-live="polite">
                            Preguntas elegidas: {preguntasElegidas.length}
                        </p>
                        {seleccion.banco.length === 0 ? (
                            <Alerta tono="aviso" titulo="El banco de esta materia no tiene preguntas disponibles">
                                Comprueba que la materia del paralelo tenga preguntas activas con puntaje válido.
                            </Alerta>
                        ) : bancoVisible.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No hay preguntas que coincidan con esta búsqueda y tema.</p>
                        ) : (
                            <ul className="max-h-[28rem] space-y-2 overflow-y-auto">
                                {bancoVisible.map((pregunta) => (
                                    <PreguntaBanco
                                        key={pregunta.pregunta_id}
                                        pregunta={pregunta}
                                        nombreTema={seleccion.temas.find((tema) => tema.tema_id === pregunta.tema_id)?.nombre ?? `Tema ${pregunta.tema_id}`}
                                        elegida={preguntasElegidas.includes(pregunta.pregunta_id)}
                                        deshabilitada={soloLectura}
                                        onCambiar={(elegida) => actualizarPreguntas((actuales) =>
                                            elegida
                                                ? [...actuales, pregunta.pregunta_id]
                                                : actuales.filter((id) => id !== pregunta.pregunta_id),
                                        )}
                                    />
                                ))}
                            </ul>
                        )}
                    </div>
                )}

                {soloLectura ? (
                    <Badge tono="emerald">No editable después de publicar</Badge>
                ) : (
                    <div className="flex flex-wrap justify-end gap-2">
                        {seleccion.formato !== 'presencial' && (
                            <button
                                type="button"
                                className={FORM_SECONDARY}
                                disabled={ocupado}
                                onClick={() => {
                                    setConfigurarPresencial(false);
                                    setBorrador(null);
                                    onFormatoPresencial(false);
                                    setErrorLocal('');
                                }}
                            >
                                Cancelar
                            </button>
                        )}
                        <button type="button" className={FORM_PRIMARY} disabled={guardarDeshabilitado} onClick={() => void guardar()}>
                            {ocupado ? 'Guardando…' : 'Guardar selección'}
                        </button>
                    </div>
                )}
            </Card>

            {evaluacion.estado === 'publicada' && (
                <Card className="space-y-4 p-4 sm:p-5">
                    <CardHeader
                        titulo="Reparto guardado"
                        descripcion="Cada pregunta se lee desde la copia congelada al publicar; se muestra la asignación del servidor."
                        accion={
                            <button type="button" className={FORM_SECONDARY} disabled={cargandoReparto} onClick={() => void recargarReparto()}>
                                {cargandoReparto ? 'Actualizando…' : 'Actualizar reparto'}
                            </button>
                        }
                    />
                    {errorReparto && <Alerta tono="error" titulo="No se pudo cargar el reparto">{errorReparto}</Alerta>}
                    {cargandoReparto && <p className="text-sm text-muted-foreground">Cargando preguntas asignadas…</p>}
                    {!cargandoReparto && !errorReparto && !reparto?.asignaciones.length && (
                        <Alerta tono="aviso" titulo="El servidor todavía no devuelve preguntas asignadas">
                            Revisa que la evaluación se haya publicado correctamente.
                        </Alerta>
                    )}
                    {!cargandoReparto && reparto && [...listaPorEquipo].map(([equipoId, asignaciones]) => {
                        const equipo = equiposPorId.get(equipoId);
                        return (
                            <section key={equipoId} className="space-y-3 rounded-lg border border-border p-3">
                                <h3 className="text-sm font-semibold">{equipo?.nombre ?? `Equipo ${equipoId}`}</h3>
                                <ol className="space-y-3">
                                    {asignaciones.map((asignacion) => {
                                        const pregunta = preguntasPorSnapshot.get(asignacion.snapshot_id);
                                        const estudiante = asignacion.estudiante_id === null
                                            ? null
                                            : estudiantesPorId.get(asignacion.estudiante_id) ?? `Estudiante ${asignacion.estudiante_id}`;
                                        return (
                                            <li key={asignacion.asignacion_id} className="rounded-md bg-muted/30 p-3">
                                                <div className="mb-2 flex flex-wrap items-center gap-2">
                                                    <Badge tono={estudiante ? 'violet' : 'blue'}>
                                                        {estudiante ? `Individual · ${estudiante}` : 'Compartida por el equipo'}
                                                    </Badge>
                                                    <Badge tono="slate">Pregunta {asignacion.orden}</Badge>
                                                    <span className="text-xs text-muted-foreground">{nota(Number(asignacion.puntaje))} pts</span>
                                                </div>
                                                <PreguntaSnapshot pregunta={pregunta} />
                                            </li>
                                        );
                                    })}
                                </ol>
                            </section>
                        );
                    })}
                </Card>
            )}
        </div>
    );
}

function PreguntaBanco({
    pregunta,
    nombreTema,
    elegida,
    deshabilitada,
    onCambiar,
}: {
    pregunta: PreguntaBancoPresencial;
    nombreTema: string;
    elegida: boolean;
    deshabilitada: boolean;
    onCambiar: (elegida: boolean) => void;
}) {
    return (
        <li className="flex items-start gap-3 rounded-lg border border-border p-3">
            <input
                className="mt-1 size-4 accent-primary"
                type="checkbox"
                aria-label={`Seleccionar pregunta ${pregunta.pregunta_id}: ${pregunta.enunciado}`}
                checked={elegida}
                disabled={deshabilitada}
                onChange={(evento) => onCambiar(evento.target.checked)}
            />
            <div className="min-w-0 flex-1">
                <p className="whitespace-pre-line text-sm">{pregunta.enunciado}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                    {nombreTema} · {dificultadEtiqueta(pregunta.dificultad)} · {nota(pregunta.puntaje)} pts
                </p>
            </div>
        </li>
    );
}

function PreguntaSnapshot({ pregunta }: { pregunta?: SnapshotPreguntaPresencial }) {
    if (!pregunta) {
        return <p className="text-sm text-muted-foreground">No se encontró la copia congelada de esta pregunta.</p>;
    }
    return (
        <div className="space-y-2">
            <p className="whitespace-pre-line text-sm">{pregunta.enunciado}</p>
            {pregunta.incisos?.map((inciso) => (
                <div key={inciso.letra} className="space-y-1 pl-3 text-sm">
                    <p>{inciso.letra}. {inciso.enunciado}</p>
                    {inciso.opciones?.map((opcion) => (
                        <p key={opcion.nro_opcion} className="pl-4 text-muted-foreground">
                            {opcion.nro_opcion}. {opcion.texto}
                        </p>
                    ))}
                </div>
            ))}
            <p className="text-xs text-muted-foreground">
                {pregunta.tema} · {dificultadEtiqueta(pregunta.dificultad)}
            </p>
        </div>
    );
}
