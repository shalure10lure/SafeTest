'use client';

import { useState } from 'react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card, CardHeader } from '@/components/ui/Card';
import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

import FotoRespuestaRevision from './FotoRespuestaRevision';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type {
    CalificacionesPresencial,
    RespuestaRevisionPresencial,
    SeguimientoPresencialDocente,
} from '../types';
import { useAccion } from '../useAccion';

function textoRespuesta(respuesta: RespuestaRevisionPresencial) {
    return Object.entries(respuesta.contenido).map(([letra, valor]) => {
        const partes = [
            typeof valor.texto === 'string' ? valor.texto : '',
            typeof valor.numero === 'number' ? String(valor.numero) : '',
            Array.isArray(valor.seleccionadas) ? `Opciones: ${valor.seleccionadas.join(', ')}` : '',
        ].filter(Boolean);
        return `${letra}. ${partes.join(' · ') || 'Sin respuesta'}`;
    }).join('\n');
}

export default function SeguimientoPresencialDocente({ evaluacionId }: { evaluacionId: number }) {
    const seguimiento = useCargaPanel(
        () => servicio.seguimientoPresencial(evaluacionId),
        'No se pudo cargar el seguimiento del examen',
        evaluacionId,
    );
    const calificaciones = useCargaPanel(
        () => servicio.calificacionesPresencial(evaluacionId),
        'No se pudieron cargar las calificaciones presenciales',
        evaluacionId,
    );
    const { ocupado, ejecutar } = useAccion();
    const [puntajes, setPuntajes] = useState<Record<number, string>>({});
    const [comentarios, setComentarios] = useState<Record<number, string>>({});

    const recargarTodo = async () => {
        await Promise.all([seguimiento.recargar(), calificaciones.recargar()]);
    };

    const calificar = async (respuesta: RespuestaRevisionPresencial) => {
        const valor = Number(puntajes[respuesta.respuesta_id] ?? respuesta.puntaje_obtenido ?? '');
        if (!Number.isFinite(valor)) return;
        const resultado = await ejecutar(
            () => servicio.calificarRespuestaPresencial(evaluacionId, respuesta.respuesta_id, {
                version: respuesta.version,
                puntaje: valor,
                retroalimentacion: comentarios[respuesta.respuesta_id] ?? respuesta.retroalimentacion,
            }),
            'No se pudo guardar la calificación',
            'Calificación guardada.',
        );
        if (resultado) await recargarTodo();
    };

    const ejecutarIa = async (respuestaId: number) => {
        const resultado = await ejecutar(
            () => servicio.solicitarCorreccionIaPresencial(evaluacionId, respuestaId),
            'No se pudo solicitar la revisión con IA',
            'La respuesta quedó en la cola de revisión IA.',
        );
        if (resultado) await recargarTodo();
    };

    const revisarIa = async (
        respuesta: RespuestaRevisionPresencial,
        accion: 'editar' | 'aceptar' | 'descartar',
    ) => {
        const propuesta = respuesta.ia_propuesta;
        if (!propuesta) return;
        const puntaje = Number(puntajes[respuesta.respuesta_id] ?? propuesta.puntaje_sugerido);
        const retroalimentacion = comentarios[respuesta.respuesta_id] ?? propuesta.retroalimentacion ?? '';
        const resultado = await ejecutar(
            () => accion === 'descartar'
                ? servicio.descartarPropuestaIaPresencial(evaluacionId, respuesta.respuesta_id, propuesta.version)
                : accion === 'aceptar'
                    ? servicio.aceptarPropuestaIaPresencial(evaluacionId, respuesta.respuesta_id, {
                        version: propuesta.version,
                        puntaje,
                        retroalimentacion,
                    })
                    : servicio.editarPropuestaIaPresencial(evaluacionId, respuesta.respuesta_id, {
                        version: propuesta.version,
                        puntaje,
                        retroalimentacion,
                    }),
            accion === 'descartar' ? 'No se pudo descartar la propuesta' : 'No se pudo revisar la propuesta',
            accion === 'aceptar' ? 'Propuesta aceptada como calificación oficial.' : undefined,
        );
        if (resultado) await recargarTodo();
    };

    if (seguimiento.error && !seguimiento.datos) {
        return <Alerta tono="error" titulo="No se pudo cargar el seguimiento">{seguimiento.error}</Alerta>;
    }
    if (calificaciones.error && !calificaciones.datos) {
        return <Alerta tono="error" titulo="No se pudieron cargar las notas">{calificaciones.error}</Alerta>;
    }
    if (!seguimiento.datos || !calificaciones.datos) {
        return <p className="text-sm text-muted-foreground">Cargando seguimiento y resultados…</p>;
    }

    const data: SeguimientoPresencialDocente = seguimiento.datos;
    const notas: CalificacionesPresencial = calificaciones.datos;
    const publicadas = notas.evaluacion.calificaciones_publicadas_en !== null;

    return (
        <div className="space-y-5">
            <Card className="space-y-3 p-5">
                <CardHeader
                    titulo="Seguimiento del examen presencial"
                    descripcion="Las preguntas compartidas se califican por equipo; las individuales, por estudiante."
                />
                <p className="text-xs text-muted-foreground">
                    Distribución: {data.evaluacion.distribucion ?? 'sin configurar'} · Ponderación grupal: {data.evaluacion.ponderacion_grupal}%.
                </p>
            </Card>

            {data.equipos.map((equipo) => (
                <Card key={equipo.equipo_id} className="space-y-4 p-5">
                    <CardHeader
                        titulo={equipo.nombre}
                        descripcion={`Integrantes: ${equipo.integrantes.map((i) => i.nombre).join(', ') || 'Sin integrantes'}`}
                    />
                    {equipo.preguntas.map((pregunta) => {
                        const respuesta = pregunta.respuesta;
                        const propuesta = respuesta?.ia_propuesta;
                        const pendienteIa = respuesta !== null &&
                            ['ia_pendiente', 'ia_procesando'].includes(respuesta.estado_correccion);
                        return (
                            <article key={pregunta.asignacion_id} className="space-y-3 rounded-lg border border-border p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Badge tono={pregunta.alcance === 'compartida' ? 'blue' : 'violet'}>
                                        {pregunta.alcance === 'compartida'
                                            ? 'Compartida por el equipo'
                                            : `Individual: ${pregunta.estudiante ?? 'Estudiante'}`}
                                    </Badge>
                                    <span className="text-xs text-muted-foreground">{pregunta.puntaje_max} puntos</span>
                                </div>
                                <p className="whitespace-pre-line text-sm font-medium">{pregunta.pregunta.enunciado}</p>
                                {respuesta ? (
                                    <div className="space-y-2">
                                        <pre className="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">{textoRespuesta(respuesta)}</pre>
                                        <p className="text-xs text-muted-foreground">
                                            Estado: {respuesta.estado_correccion} · Puntaje: {respuesta.puntaje_obtenido ?? 'pendiente'}
                                        </p>
                                        {respuesta.fotos.length > 0 && (
                                            <div className="space-y-2">
                                                <p className="text-xs text-muted-foreground">
                                                    {respuesta.fotos.length} foto(s) de procedimiento adjunta(s); se procesan con la revisión IA.
                                                </p>
                                                <div className="grid gap-2 sm:grid-cols-2">
                                                    {respuesta.fotos.map((foto) => (
                                                        <FotoRespuestaRevision
                                                            key={foto.imagen_id}
                                                            evaluacionId={evaluacionId}
                                                            respuestaId={respuesta.respuesta_id}
                                                            imagenId={foto.imagen_id}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        {propuesta && ['lista', 'modificada', 'error'].includes(propuesta.estado) && (
                                            <div className="space-y-2 rounded-md border border-amber-300 p-3">
                                                <p className="text-sm font-medium">Propuesta IA · {propuesta.estado}</p>
                                                {propuesta.items?.map((item) => (
                                                    <p key={item.letra} className="text-xs text-muted-foreground">
                                                        {item.letra}: {item.puntaje_sugerido}/{item.puntaje_max}
                                                        {item.explicacion ? ` — ${item.explicacion}` : ''}
                                                    </p>
                                                ))}
                                                {propuesta.estado !== 'error' && (
                                                    <>
                                                        <label className="block space-y-1 text-xs font-medium">
                                                            Puntaje propuesto
                                                            <input
                                                                type="number"
                                                                min="0"
                                                                max={pregunta.puntaje_max}
                                                                step="0.01"
                                                                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                                                value={puntajes[respuesta.respuesta_id] ?? propuesta.puntaje_sugerido ?? ''}
                                                                onChange={(event) => setPuntajes((actual) => ({
                                                                    ...actual,
                                                                    [respuesta.respuesta_id]: event.target.value,
                                                                }))}
                                                            />
                                                        </label>
                                                        <textarea
                                                            aria-label="Retroalimentación propuesta"
                                                            className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                                                            value={comentarios[respuesta.respuesta_id] ?? propuesta.retroalimentacion ?? ''}
                                                            onChange={(event) => setComentarios((actual) => ({
                                                                ...actual,
                                                                [respuesta.respuesta_id]: event.target.value,
                                                            }))}
                                                        />
                                                        <div className="flex flex-wrap gap-2">
                                                            <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => void revisarIa(respuesta, 'editar')}>Guardar ajuste</button>
                                                            <button type="button" className={FORM_PRIMARY} disabled={ocupado} onClick={() => void revisarIa(respuesta, 'aceptar')}>Aceptar como nota</button>
                                                            <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => void revisarIa(respuesta, 'descartar')}>Descartar propuesta</button>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        )}
                                        {respuesta.estado_correccion !== 'manual' && respuesta.estado_correccion !== 'ia_aceptada' && (
                                            <div className="grid gap-2 sm:grid-cols-[10rem_1fr_auto]">
                                                <input
                                                    aria-label="Puntaje manual"
                                                    type="number"
                                                    min="0"
                                                    max={pregunta.puntaje_max}
                                                    step="0.01"
                                                    className="rounded-md border border-input bg-background px-3 py-2 text-sm"
                                                    value={puntajes[respuesta.respuesta_id] ?? respuesta.puntaje_obtenido ?? ''}
                                                    onChange={(event) => setPuntajes((actual) => ({
                                                        ...actual,
                                                        [respuesta.respuesta_id]: event.target.value,
                                                    }))}
                                                />
                                                <input
                                                    aria-label="Retroalimentación manual"
                                                    className="rounded-md border border-input bg-background px-3 py-2 text-sm"
                                                    placeholder="Retroalimentación"
                                                    value={comentarios[respuesta.respuesta_id] ?? respuesta.retroalimentacion ?? ''}
                                                    onChange={(event) => setComentarios((actual) => ({
                                                        ...actual,
                                                        [respuesta.respuesta_id]: event.target.value,
                                                    }))}
                                                />
                                                <button type="button" className={FORM_SECONDARY} disabled={ocupado || pendienteIa} onClick={() => void calificar(respuesta)}>
                                                    Guardar puntaje manual
                                                </button>
                                            </div>
                                        )}
                                        {respuesta.estado_correccion !== 'manual' && respuesta.estado_correccion !== 'ia_aceptada' && (
                                            <button type="button" className={FORM_SECONDARY} disabled={ocupado || pendienteIa} onClick={() => void ejecutarIa(respuesta.respuesta_id)}>
                                                {pendienteIa ? 'Revisión IA en curso…' : 'Solicitar revisión IA'}
                                            </button>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">Todavía no hay respuesta guardada.</p>
                                )}
                            </article>
                        );
                    })}
                </Card>
            ))}

            <Card className="space-y-3 p-5">
                <CardHeader titulo="Resultados por estudiante" descripcion="Las notas se normalizan sobre el máximo de cada distribución." />
                {notas.resumen.pendientes_ia > 0 && (
                    <Alerta tono="aviso" titulo="Hay propuestas IA pendientes">
                        Deben revisarse o descartarse antes de publicar las calificaciones.
                    </Alerta>
                )}
                <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-sm">
                        <thead><tr className="border-b border-border text-xs text-muted-foreground">
                            <th className="py-2">Estudiante</th><th>Equipo</th><th className="text-right">Compartida</th><th className="text-right">Individual</th><th className="text-right">Final</th>
                        </tr></thead>
                        <tbody>
                            {notas.filas.map((fila) => (
                                <tr key={fila.estudiante_id} className="border-b border-border/60">
                                    <td className="py-2">{fila.nombre_completo}</td>
                                    <td>{fila.equipo ?? 'Sin equipo'}</td>
                                    <td className="text-right">{fila.nota_compartida === null ? '—' : `${fila.nota_compartida.toFixed(2)}%`}</td>
                                    <td className="text-right">{fila.nota_individual === null ? '—' : `${fila.nota_individual.toFixed(2)}%`}</td>
                                    <td className="text-right font-semibold">{fila.nota_final === null ? 'Pendiente' : `${fila.nota_final.toFixed(2)}%`}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <Badge tono={publicadas ? 'emerald' : 'slate'}>{publicadas ? 'Calificaciones publicadas' : 'Calificaciones ocultas'}</Badge>
                    {publicadas ? (
                        <button
                            type="button"
                            className={FORM_SECONDARY}
                            disabled={ocupado}
                            onClick={async () => {
                                const result = await ejecutar(
                                    () => servicio.ocultarCalificacionesPresencial(evaluacionId),
                                    'No se pudieron ocultar las calificaciones',
                                    'Calificaciones ocultas.',
                                );
                                if (result) await recargarTodo();
                            }}
                        >
                            Ocultar calificaciones
                        </button>
                    ) : (
                        <button
                            type="button"
                            className={FORM_PRIMARY}
                            disabled={ocupado || notas.resumen.pendientes_ia > 0 || notas.resumen.pendientes > 0}
                            onClick={async () => {
                                const result = await ejecutar(
                                    () => servicio.publicarCalificacionesPresencial(evaluacionId),
                                    'No se pudieron publicar las calificaciones',
                                    'Calificaciones publicadas.',
                                );
                                if (result) await recargarTodo();
                            }}
                        >
                            Publicar calificaciones
                        </button>
                    )}
                </div>
            </Card>
        </div>
    );
}
