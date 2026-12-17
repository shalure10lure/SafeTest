'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Trash2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import BotonVolver from '@/components/ui/BotonVolver';
import { Badge, Card, CardHeader } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { useToast } from '@/components/ui/ToastProvider';
import { ROUTES } from '@/constants/routes';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';
import { describirError } from '@/lib/mensajes';
import FormulaRenderizada from '@/features/preguntas/components/FormulaRenderizada';
import TablaRecurso from '@/features/preguntas/components/TablaRecurso';
import TextoConFormulas from '@/features/preguntas/components/TextoConFormulas';
import type { ContenidoTabla } from '@/features/preguntas/types';

import { fechaHora } from '../formato';
import { estudianteGrupalService } from '../services/estudiante-grupal.service';
import type {
    PreguntaRendicionPresencial,
    RendicionPresencialEstudiante,
    RespuestaIncisoPresencial,
} from '../types';

type ColaGuardado = {
    timer: ReturnType<typeof setTimeout> | null;
    pendiente: Record<string, RespuestaIncisoPresencial> | null;
    enCurso: Promise<void> | null;
};

function tiempoTexto(ms: number): string {
    const total = Math.max(0, Math.ceil(ms / 1000));
    const horas = Math.floor(total / 3600);
    const minutos = Math.floor((total % 3600) / 60);
    const segundos = total % 60;
    return horas > 0
        ? `${horas}:${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`
        : `${minutos}:${String(segundos).padStart(2, '0')}`;
}

function leerTabla(value: string | null | undefined): ContenidoTabla | null {
    if (!value) return null;
    try {
        const parsed: unknown = JSON.parse(value);
        if (
            typeof parsed === 'object' &&
            parsed !== null &&
            'encabezado' in parsed &&
            typeof parsed.encabezado === 'boolean' &&
            'filas' in parsed &&
            Array.isArray(parsed.filas) &&
            parsed.filas.every((fila) => Array.isArray(fila) && fila.every((celda) => typeof celda === 'string'))
        ) {
            return { encabezado: parsed.encabezado, filas: parsed.filas as string[][] };
        }
    } catch {
        return null;
    }
    return null;
}

export default function RendicionPresencialView({ id }: { id: number }) {
    const { datos, cargando, error, estado, recargar } = useCargaPanel(
        () => estudianteGrupalService.obtenerRendicionPresencial(id),
        'No se pudo cargar el examen presencial',
        id,
    );
    const [local, setLocal] = useState<RendicionPresencialEstudiante | null>(null);
    const [respuestasLocales, setRespuestasLocales] = useState(
        new Map<number, PreguntaRendicionPresencial['respuesta']>(),
    );
    const [guardando, setGuardando] = useState(new Set<number>());
    const [subiendoFoto, setSubiendoFoto] = useState(new Set<string>());
    const [fotosUrl, setFotosUrl] = useState(new Map<string, string>());
    const [ahoraServidor, setAhoraServidor] = useState(0);
    const [enviando, setEnviando] = useState<'compartida' | 'individual' | null>(null);
    const [confirmando, setConfirmando] = useState<'compartida' | 'individual' | null>(null);
    const colas = useRef(new Map<number, ColaGuardado>());
    const versiones = useRef(new Map<number, number>());
    const yaRecargoAlVencer = useRef(false);
    const yaRecargoAlAbrir = useRef(false);
    const toast = useToast();
    const examen = local && local.evaluacion.id === id ? local : datos;
    const horaServidor = examen?.server_now;

    useEffect(() => {
        if (!horaServidor) return;
        const horaInicial = Date.parse(horaServidor);
        const relojInicial = performance.now();
        const actualizar = () =>
            setAhoraServidor(horaInicial + (performance.now() - relojInicial));
        const timer = setInterval(actualizar, 500);
        const primeraActualizacion = setTimeout(actualizar, 0);
        return () => {
            clearInterval(timer);
            clearTimeout(primeraActualizacion);
        };
    }, [horaServidor]);

    const recargarDatos = useCallback(async () => {
        const actualizados = await estudianteGrupalService.obtenerRendicionPresencial(id);
        setLocal(actualizados);
        const nuevasVersiones = new Map<number, number>();
        for (const pregunta of actualizados.preguntas) {
            nuevasVersiones.set(pregunta.asignacion_id, pregunta.respuesta.version);
        }
        setRespuestasLocales(new Map());
        versiones.current = nuevasVersiones;
        yaRecargoAlVencer.current =
            Date.parse(actualizados.server_now) >=
            Date.parse(actualizados.evaluacion.disponible_hasta);
        yaRecargoAlAbrir.current =
            Date.parse(actualizados.server_now) >=
            Date.parse(actualizados.evaluacion.disponible_desde);
        return actualizados;
    }, [id]);

    const vaciarCola = useCallback(async function vaciarColaImpl(asignacionId: number): Promise<void> {
        const cola = colas.current.get(asignacionId);
        if (!cola) return;
        if (cola.timer) clearTimeout(cola.timer);
        cola.timer = null;
        if (cola.enCurso) {
            await cola.enCurso;
            if (cola.pendiente) await vaciarCola(asignacionId);
            return;
        }
        if (!cola.pendiente) return;

        const contenido = cola.pendiente;
        cola.pendiente = null;
        setGuardando((actual) => new Set(actual).add(asignacionId));
        cola.enCurso = (async () => {
            try {
                const pregunta = examen?.preguntas.find(
                    (actual) => actual.asignacion_id === asignacionId,
                );
                const guardada = await estudianteGrupalService.guardarRespuestaPresencial(
                    id,
                    asignacionId,
                    contenido,
                    versiones.current.get(asignacionId) ??
                        pregunta?.respuesta.version ??
                        0,
                );
                versiones.current.set(asignacionId, guardada.version);
                setRespuestasLocales((actual) => {
                    const siguiente = new Map(actual);
                    const respuesta = siguiente.get(asignacionId);
                    if (respuesta) siguiente.set(asignacionId, { ...respuesta, version: guardada.version });
                    return siguiente;
                });
            } catch (e) {
                const { titulo, detalle } = describirError(e, 'No se pudo guardar la respuesta');
                toast.error(titulo, detalle);
                try {
                    await recargarDatos();
                } catch {
                    await recargar();
                }
            } finally {
                cola.enCurso = null;
                setGuardando((actual) => {
                    const siguiente = new Set(actual);
                    siguiente.delete(asignacionId);
                    return siguiente;
                });
            }
        })();
        await cola.enCurso;
        if (cola.pendiente) await vaciarColaImpl(asignacionId);
    }, [examen, id, recargar, recargarDatos, toast]);

    const programarGuardado = (
        pregunta: PreguntaRendicionPresencial,
        contenido: Record<string, RespuestaIncisoPresencial>,
    ) => {
        const cola = colas.current.get(pregunta.asignacion_id) ?? {
            timer: null,
            pendiente: null,
            enCurso: null,
        };
        if (cola.timer) clearTimeout(cola.timer);
        cola.pendiente = contenido;
        cola.timer = setTimeout(() => {
            void vaciarCola(pregunta.asignacion_id);
        }, 650);
        colas.current.set(pregunta.asignacion_id, cola);
    };

    const cambiarInciso = (
        pregunta: PreguntaRendicionPresencial,
        letra: string,
        cambio: Partial<RespuestaIncisoPresencial>,
    ) => {
        const respuesta = respuestasLocales.get(pregunta.asignacion_id) ?? pregunta.respuesta;
        const contenido = {
            ...respuesta.contenido,
            [letra]: {
                ...respuesta.contenido[letra],
                ...cambio,
            },
        };
        setRespuestasLocales((actual) => {
            const siguiente = new Map(actual);
            siguiente.set(pregunta.asignacion_id, { ...respuesta, contenido });
            return siguiente;
        });
        programarGuardado(pregunta, contenido);
    };

    const entregar = async (alcance: 'compartida' | 'individual') => {
        setEnviando(alcance);
        try {
            for (const pregunta of examen?.preguntas ?? []) {
                if (pregunta.alcance === alcance) await vaciarCola(pregunta.asignacion_id);
            }
            await estudianteGrupalService.entregarPresencial(id, alcance);
            await recargarDatos();
            setConfirmando(null);
            toast.exito('Rendición guardada', 'Tus respuestas quedaron enviadas para este tipo de preguntas.');
        } catch (e) {
            const { titulo, detalle } = describirError(e, 'No se pudo entregar la rendición');
            toast.error(titulo, detalle);
        } finally {
            setEnviando(null);
        }
    };

    const inicio = Date.parse(examen?.evaluacion.disponible_desde ?? '');
    const cierre = Date.parse(examen?.evaluacion.disponible_hasta ?? '');
    const disponible = Boolean(examen) && ahoraServidor >= inicio && ahoraServidor < cierre;
    const restante = cierre - ahoraServidor;
    const porAlcance = {
        compartida: (examen?.preguntas ?? []).filter((p) => p.alcance === 'compartida'),
        individual: (examen?.preguntas ?? []).filter((p) => p.alcance === 'individual'),
    };
    const respuestaDe = (pregunta: PreguntaRendicionPresencial) =>
        respuestasLocales.get(pregunta.asignacion_id) ?? pregunta.respuesta;
    const respondida = (pregunta: PreguntaRendicionPresencial) => {
        const respuesta = respuestaDe(pregunta);
        return pregunta.pregunta.incisos.length > 0 &&
            pregunta.pregunta.incisos.every((inciso) => {
                const valor = respuesta.contenido[inciso.letra];
                return Boolean(
                    (typeof valor?.texto === 'string' && valor.texto.trim()) ||
                    (valor?.seleccionadas?.length ?? 0) > 0 ||
                    (typeof valor?.numero === 'number' && Number.isFinite(valor.numero)) ||
                    respuesta.fotos.some((foto) => foto.letra === inciso.letra),
                );
            });
    };
    const claveFoto = (asignacionId: number, imagenId: string) =>
        `${asignacionId}:${imagenId}`;
    const bloqueada = (alcance: 'compartida' | 'individual') =>
        !disponible || examen?.rendiciones[alcance] !== 'en_curso';

    const subirFoto = async (
        pregunta: PreguntaRendicionPresencial,
        letra: string,
        archivo: File | undefined,
    ) => {
        if (!archivo) return;
        const clave = `${pregunta.asignacion_id}:${letra}`;
        setSubiendoFoto((actual) => new Set(actual).add(clave));
        try {
            await vaciarCola(pregunta.asignacion_id);
            await estudianteGrupalService.subirFotoPresencial(
                id,
                pregunta.asignacion_id,
                letra,
                archivo,
            );
            await recargarDatos();
            toast.exito('Foto adjuntada', 'La imagen quedó guardada con tu respuesta.');
        } catch (e) {
            const { titulo, detalle } = describirError(e, 'No se pudo adjuntar la foto');
            toast.error(titulo, detalle);
        } finally {
            setSubiendoFoto((actual) => {
                const siguiente = new Set(actual);
                siguiente.delete(clave);
                return siguiente;
            });
        }
    };

    const eliminarFoto = async (
        pregunta: PreguntaRendicionPresencial,
        imagenId: string,
    ) => {
        try {
            await estudianteGrupalService.eliminarFotoPresencial(
                id,
                pregunta.asignacion_id,
                imagenId,
            );
            await recargarDatos();
            toast.exito('Foto eliminada');
        } catch (e) {
            const { titulo, detalle } = describirError(e, 'No se pudo eliminar la foto');
            toast.error(titulo, detalle);
        }
    };

    useEffect(() => {
        let cancelado = false;
        const urls = new Map<string, string>();
        const fotos = examen?.preguntas.flatMap((pregunta) =>
            pregunta.respuesta.fotos.map((foto) => ({ pregunta, foto })),
        ) ?? [];
        void Promise.all(fotos.map(async ({ pregunta, foto }) => {
            const url = await estudianteGrupalService.cargarFotoPresencial(
                id,
                pregunta.asignacion_id,
                foto.imagen_id,
            );
            urls.set(claveFoto(pregunta.asignacion_id, foto.imagen_id), url);
        })).then(() => {
            if (cancelado) {
                urls.forEach((url) => URL.revokeObjectURL(url));
                return;
            }
            setFotosUrl(urls);
        }).catch((error: unknown) => {
            urls.forEach((url) => URL.revokeObjectURL(url));
            const { titulo, detalle } = describirError(error, 'No se pudieron cargar las fotos de respuesta');
            toast.error(titulo, detalle);
        });
        return () => {
            cancelado = true;
            urls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [examen?.preguntas, id, toast]);

    useEffect(() => {
        if (
            !examen ||
            ahoraServidor < Date.parse(examen.evaluacion.disponible_hasta) ||
            yaRecargoAlVencer.current
        ) return;
        yaRecargoAlVencer.current = true;
        void recargarDatos().catch(() => {
            void recargar();
        });
    }, [ahoraServidor, examen, recargar, recargarDatos]);

    useEffect(() => {
        if (
            !examen ||
            ahoraServidor < Date.parse(examen.evaluacion.disponible_desde) ||
            yaRecargoAlAbrir.current
        ) return;
        yaRecargoAlAbrir.current = true;
        void recargarDatos().catch(() => {
            void recargar();
        });
    }, [ahoraServidor, examen, recargar, recargarDatos]);

    useEffect(() => () => {
        for (const cola of colas.current.values()) {
            if (cola.timer) clearTimeout(cola.timer);
        }
    }, []);

    if (cargando && !examen) return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando examen…</p>;
    if (!examen || error) {
        return (
            <div className="space-y-4">
                <BotonVolver href={ROUTES.estudiante.evaluacionesGrupales}>Volver</BotonVolver>
                <Alerta tono="error" titulo={estado === 404 ? 'El examen no existe o no está disponible para tu cuenta' : 'No se pudo cargar el examen'}>
                    {error}
                </Alerta>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <BotonVolver href={ROUTES.estudiante.evaluacionesGrupales}>Volver a mis evaluaciones grupales</BotonVolver>
            <header className="space-y-2">
                <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{examen.evaluacion.titulo}</h1>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                    <Badge tono={disponible ? 'emerald' : restante <= 0 ? 'slate' : 'blue'}>
                        {restante <= 0 ? 'Cerrado' : disponible ? 'En curso' : 'Próximamente'}
                    </Badge>
                    <span className="text-muted-foreground">Equipo: {examen.equipo.nombre}</span>
                    <span className="text-muted-foreground">Cierre: {fechaHora(examen.evaluacion.disponible_hasta)}</span>
                </div>
            </header>

            {restante > 0 && (
                <Card className="flex items-center justify-between gap-4 p-4" aria-live="polite">
                    <span className="text-sm font-medium">Tiempo restante</span>
                    <strong className="font-mono text-lg tabular-nums">{tiempoTexto(restante)}</strong>
                </Card>
            )}
            {ahoraServidor < inicio && (
                <Alerta tono="info" titulo="El examen todavía no está disponible">
                    El acceso abrirá el {fechaHora(examen.evaluacion.disponible_desde)}. El temporizador usa el horario del servidor.
                </Alerta>
            )}
            {restante <= 0 && (
                <Alerta tono="aviso" titulo="El horario del examen terminó">
                    Las respuestas guardadas se conservaron. Ya no se pueden modificar.
                </Alerta>
            )}
            <Card className="space-y-3 p-5">
                <CardHeader titulo={`Tu equipo: ${examen.equipo.nombre}`} />
                {examen.evaluacion.descripcion && <p className="whitespace-pre-line text-sm">{examen.evaluacion.descripcion}</p>}
            </Card>
            {examen.calificacion && (
                <Card className="space-y-2 p-5">
                    <CardHeader titulo="Calificaciones publicadas" descripcion="Resultado normalizado sobre 100 puntos." />
                    {examen.calificacion.nota_compartida !== null && (
                        <p className="text-sm">Nota compartida: {examen.calificacion.nota_compartida.toFixed(2)}%</p>
                    )}
                    {examen.calificacion.nota_individual !== null && (
                        <p className="text-sm">Nota individual: {examen.calificacion.nota_individual.toFixed(2)}%</p>
                    )}
                    <p className="text-sm font-semibold">Nota final: {examen.calificacion.nota_final === null ? 'Pendiente' : `${examen.calificacion.nota_final.toFixed(2)}%`}</p>
                </Card>
            )}

            {(['compartida', 'individual'] as const).map((alcance) => {
                const preguntas = porAlcance[alcance];
                const estadoRendicion = examen.rendiciones[alcance];
                const preguntasRespondidas = preguntas.filter(respondida);
                const pendientes = preguntas
                    .map((pregunta, indice) => ({ pregunta, numero: indice + 1 }))
                    .filter(({ pregunta }) => !respondida(pregunta));
                if (estadoRendicion === null && preguntas.length === 0) return null;
                return (
                    <section key={alcance} className="space-y-3">
                        <Card className="space-y-4 p-5">
                            <CardHeader
                                titulo={alcance === 'compartida' ? 'Preguntas compartidas del equipo' : 'Tus preguntas individuales'}
                                descripcion={alcance === 'compartida'
                                    ? 'La respuesta se comparte con los integrantes de tu equipo.'
                                    : 'Estas preguntas solo están asignadas a tu cuenta.'}
                            />
                            {preguntas.map((pregunta, indice) => (
                                <article key={pregunta.asignacion_id} className="space-y-3 rounded-lg border border-border p-4">
                                    <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
                                        <span>Pregunta {indice + 1} · {pregunta.pregunta.tema}</span>
                                        <span>{pregunta.puntaje_max} puntos</span>
                                    </div>
                                    <p className="text-sm font-medium">
                                        <TextoConFormulas texto={pregunta.pregunta.enunciado} />
                                    </p>
                                    {pregunta.pregunta.recursos.map((recurso, recursoIndex) => (
                                        recurso.tipo === 'imagen' && recurso.datos_base64
                                            ? <Image key={recursoIndex} alt={recurso.nombre_original ?? 'Imagen de la pregunta'} className="max-h-96 max-w-full rounded-md object-contain" src={`data:${recurso.mime_type ?? 'image/png'};base64,${recurso.datos_base64}`} width={960} height={720} unoptimized />
                                            : recurso.tipo === 'formula' && recurso.contenido
                                                ? <FormulaRenderizada key={recursoIndex} latex={recurso.contenido} />
                                                : recurso.tipo === 'tabla'
                                                    ? (() => {
                                                        const tabla = leerTabla(recurso.contenido);
                                                        return tabla
                                                            ? <TablaRecurso key={recursoIndex} tabla={tabla} />
                                                            : <p key={recursoIndex} className="text-sm text-destructive">No se pudo mostrar una tabla de la pregunta.</p>;
                                                    })()
                                                    : null
                                    ))}
                                    {pregunta.pregunta.incisos.map((inciso) => (
                                        <div key={inciso.letra} className="space-y-2 border-t border-border pt-3">
                                            <p className="text-sm">
                                                {inciso.letra}. <TextoConFormulas texto={inciso.enunciado} />
                                            </p>
                                            {inciso.tipo_respuesta === 'opcion_unica' || inciso.tipo_respuesta === 'verdadero_falso'
                                                ? inciso.opciones.map((opcion) => (
                                                    <label key={opcion.nro_opcion} className="flex items-center gap-2 text-sm">
                                                        <input
                                                            type="radio"
                                                            name={`p${pregunta.asignacion_id}-${inciso.letra}`}
                                                            checked={(respuestaDe(pregunta).contenido[inciso.letra]?.seleccionadas ?? [])[0] === opcion.nro_opcion}
                                                            disabled={bloqueada(alcance)}
                                                            onChange={() => cambiarInciso(pregunta, inciso.letra, { seleccionadas: [opcion.nro_opcion] })}
                                                        />
                                                        <TextoConFormulas texto={opcion.texto} />
                                                    </label>
                                                ))
                                                : inciso.tipo_respuesta === 'opcion_multiple'
                                                    ? inciso.opciones.map((opcion) => {
                                                        const seleccionadas = respuestaDe(pregunta).contenido[inciso.letra]?.seleccionadas ?? [];
                                                        return (
                                                            <label key={opcion.nro_opcion} className="flex items-center gap-2 text-sm">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={seleccionadas.includes(opcion.nro_opcion)}
                                                                    disabled={bloqueada(alcance)}
                                                                    onChange={() => cambiarInciso(pregunta, inciso.letra, {
                                                                        seleccionadas: seleccionadas.includes(opcion.nro_opcion)
                                                                            ? seleccionadas.filter((n) => n !== opcion.nro_opcion)
                                                                            : [...seleccionadas, opcion.nro_opcion],
                                                                    })}
                                                                />
                                                                <TextoConFormulas texto={opcion.texto} />
                                                            </label>
                                                        );
                                                    })
                                                    : inciso.tipo_respuesta === 'numerica'
                                                        ? <label className="block space-y-1 text-xs font-medium">
                                                            Respuesta numérica
                                                            <input
                                                                className={FORM_INPUT}
                                                                type="number"
                                                                value={respuestaDe(pregunta).contenido[inciso.letra]?.numero ?? ''}
                                                                disabled={bloqueada(alcance)}
                                                                onChange={(event) => cambiarInciso(pregunta, inciso.letra, {
                                                                    numero: event.target.value === '' ? null : Number(event.target.value),
                                                                })}
                                                            />
                                                        </label>
                                                        : <label className="block space-y-1 text-xs font-medium">
                                                            Respuesta
                                                            <textarea
                                                                className={`${FORM_INPUT} min-h-24`}
                                                                maxLength={10_000}
                                                                value={respuestaDe(pregunta).contenido[inciso.letra]?.texto ?? ''}
                                                                disabled={bloqueada(alcance)}
                                                                onChange={(event) => cambiarInciso(pregunta, inciso.letra, { texto: event.target.value })}
                                                            />
                                                        </label>
                                            }
                                            {pregunta.pregunta.requiere_procedimiento && (
                                                <div className="space-y-2">
                                                    <label className="block space-y-1 text-xs font-medium">
                                                        Foto del procedimiento (opcional)
                                                        <input
                                                            className={`${FORM_INPUT} cursor-pointer`}
                                                            type="file"
                                                            accept="image/png,image/jpeg,image/webp"
                                                            disabled={bloqueada(alcance) || subiendoFoto.has(`${pregunta.asignacion_id}:${inciso.letra}`)}
                                                            onChange={(event) => {
                                                                void subirFoto(pregunta, inciso.letra, event.target.files?.[0]);
                                                                event.currentTarget.value = '';
                                                            }}
                                                        />
                                                    </label>
                                                    {respuestaDe(pregunta).fotos
                                                        .filter((foto) => foto.letra === inciso.letra)
                                                        .map((foto) => {
                                                            const key = claveFoto(pregunta.asignacion_id, foto.imagen_id);
                                                            const url = fotosUrl.get(key);
                                                            return (
                                                                <div key={foto.imagen_id} className="flex items-start gap-3 rounded-md border border-border p-2">
                                                                    {url && <Image src={url} alt="Foto de tu procedimiento" width={240} height={180} unoptimized className="max-h-44 w-auto rounded object-contain" />}
                                                                    {!bloqueada(alcance) && (
                                                                        <button
                                                                            type="button"
                                                                            className={FORM_SECONDARY}
                                                                            aria-label="Eliminar foto del procedimiento"
                                                                            onClick={() => void eliminarFoto(pregunta, foto.imagen_id)}
                                                                        >
                                                                            <Trash2 className="size-4" aria-hidden="true" /> Eliminar
                                                                        </button>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                    {pregunta.respuesta.puntaje_obtenido !== undefined && (
                                        <div className="space-y-1 rounded-md bg-muted p-3 text-sm">
                                            <p className="font-semibold">
                                                Puntaje publicado: {pregunta.respuesta.puntaje_obtenido ?? 'Pendiente'} / {pregunta.puntaje_max}
                                            </p>
                                            {pregunta.respuesta.retroalimentacion && (
                                                <p className="whitespace-pre-line text-muted-foreground">{pregunta.respuesta.retroalimentacion}</p>
                                            )}
                                        </div>
                                    )}
                                    {guardando.has(pregunta.asignacion_id) && (
                                        <p className="text-xs text-muted-foreground" aria-live="polite">Guardando respuesta…</p>
                                    )}
                                </article>
                            ))}
                            {estadoRendicion === 'en_curso' && (
                                <button
                                    type="button"
                                    className={FORM_PRIMARY}
                                    disabled={!disponible || enviando !== null || subiendoFoto.size > 0 || preguntas.some((p) => guardando.has(p.asignacion_id))}
                                    onClick={() => setConfirmando(alcance)}
                                >
                                    Entregar {alcance === 'compartida' ? 'respuestas del equipo' : 'mis respuestas'}
                                </button>
                            )}
                            <ConfirmDialog
                                abierto={confirmando === alcance}
                                titulo={`Revisar ${alcance === 'compartida' ? 'respuestas del equipo' : 'tus respuestas'} antes de entregar`}
                                textoCancelar="Volver y revisar"
                                textoConfirmar="Confirmar entrega"
                                procesando={enviando === alcance}
                                onConfirmar={() => void entregar(alcance)}
                                onCancelar={() => enviando !== alcance && setConfirmando(null)}
                            >
                                <p>
                                    Respondidas: <strong>{preguntasRespondidas.length} de {preguntas.length}</strong>
                                </p>
                                <p>
                                    Sin responder: <strong>{pendientes.length}</strong>
                                </p>
                                {pendientes.length > 0 ? (
                                    <>
                                        <p>Revisa estas preguntas pendientes. También puedes entregar sin responderlas.</p>
                                        <ul className="list-inside list-disc space-y-1">
                                            {pendientes.map(({ pregunta, numero }) => (
                                                <li key={pregunta.asignacion_id}>
                                                    Pregunta {numero}: <TextoConFormulas texto={pregunta.pregunta.enunciado} />
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                ) : (
                                    <p>Todas las preguntas de esta sección tienen respuesta.</p>
                                )}
                                <p>Después de confirmar, no podrás modificar estas respuestas.</p>
                            </ConfirmDialog>
                            {estadoRendicion === 'entregada' && (
                                <Badge tono="emerald">Entregada · solo lectura</Badge>
                            )}
                            {estadoRendicion === 'cerrada' && (
                                <Badge tono="slate">Cerrada</Badge>
                            )}
                            {preguntas.length === 0 && estadoRendicion === 'en_curso' && disponible && (
                                <button type="button" className={FORM_SECONDARY} onClick={() => void recargar()}>Actualizar preguntas</button>
                            )}
                        </Card>
                    </section>
                );
            })}
        </div>
    );
}
