'use client';

import { useState } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Badge, Card, StatCard } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';
import { describirError } from '@/lib/mensajes';
import { ClipboardCheck, Users, TrendingUp } from 'lucide-react';

import { fechaHora, nota } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal, TablaCalificaciones } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
}

export default function ResultadosGrupal({ evaluacion }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const { datos: cargada, error: errorCarga } = useCargaPanel(
        () => servicio.tabla(evaluacion.id),
        'No se pudieron cargar las calificaciones',
        evaluacion.id,
    );
    // Lo que devuelve el servidor tras publicar/ocultar reemplaza lo cargado.
    const [local, setTabla] = useState<TablaCalificaciones | null>(null);
    const tabla = local ?? cargada;
    const [error, setError] = useState('');
    const [forzar, setForzar] = useState<{ pendientes: number } | null>(null);
    const [confirmarOcultar, setConfirmarOcultar] = useState(false);

    const publicar = async (conForzar: boolean) => {
        setForzar(null);
        try {
            setTabla(await servicio.publicarCalificaciones(evaluacion.id, conForzar));
        } catch (e) {
            // El servidor avisa cuántos estudiantes no tienen nota final: se pregunta antes de publicar.
            if (axios.isAxiosError<{ pendientes?: number }>(e) && e.response?.status === 409 && e.response.data?.pendientes) {
                setForzar({ pendientes: e.response.data.pendientes });
                return;
            }
            const { titulo, detalle } = describirError(e, 'No se pudieron publicar las notas');
            setError(`${titulo}. ${detalle}`);
        }
    };

    const ocultar = async () => {
        setConfirmarOcultar(false);
        const nueva = await ejecutar(
            () => servicio.ocultarCalificaciones(evaluacion.id),
            'No se pudieron ocultar las notas',
            'Las notas ya no son visibles para los estudiantes.',
        );
        if (nueva) setTabla(nueva);
    };

    if (errorCarga && !tabla) return <Alerta tono="error" titulo="No se pudieron cargar las calificaciones">{errorCarga}</Alerta>;
    if (!tabla) return <p className="text-sm text-muted-foreground">Cargando calificaciones…</p>;

    const publicadas = tabla.evaluacion.calificaciones_publicadas_en !== null;
    const soloGrupal = evaluacion.modalidad === 'documento';

    return (
        <div className="space-y-5">
            {error && <Alerta tono="error" titulo={error} onCerrar={() => setError('')} />}

            <div className="grid gap-3 sm:grid-cols-3">
                <StatCard
                    etiqueta="Equipos que entregaron"
                    valor={`${tabla.equipos.filter((e) => e.entregado_en).length}/${tabla.equipos.length}`}
                    icono={Users}
                    tono="blue"
                />
                <StatCard etiqueta="Con nota final" valor={tabla.resumen.con_nota_final} icono={ClipboardCheck} tono="emerald" />
                <StatCard etiqueta="Promedio" valor={nota(tabla.resumen.promedio)} icono={TrendingUp} tono="violet" />
            </div>

            <Alerta tono="info" titulo="Cómo revisar y calificar">
                <ol className="list-decimal space-y-0.5 pl-5">
                    <li>Entra a cada equipo con «Revisar»: verás su documento, respuestas, evidencias de participación y la propuesta de la IA.</li>
                    <li>
                        {soloGrupal
                            ? 'Pon la nota del equipo; se aplicará por igual a todos sus integrantes.'
                            : 'Pon la nota del equipo y la nota individual de cada integrante.'}
                    </li>
                    <li>Cuando todos tengan nota, publica las notas para que los estudiantes las vean.</li>
                </ol>
            </Alerta>

            <section aria-label="Equipos para revisar" className="space-y-2">
                <h3 className="text-sm font-semibold">Equipos</h3>
                <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
                    <table className="w-full min-w-[760px] table-auto text-left text-sm">
                        <caption className="sr-only">Estado de cada equipo</caption>
                        <thead className="border-b border-border bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                            <tr>
                                <th scope="col" className="px-4 py-3">Equipo</th>
                                <th scope="col" className="px-4 py-3">Entrega</th>
                                {evaluacion.modalidad !== 'preguntas' && <th scope="col" className="px-4 py-3">Propuesta IA</th>}
                                <th scope="col" className="px-4 py-3 text-right">Nota equipo</th>
                                {!soloGrupal && <th scope="col" className="px-4 py-3">Partes individuales</th>}
                                <th scope="col" className="px-4 py-3 text-right">
                                    <span className="sr-only">Acción</span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                            {tabla.equipos.map((equipo) => (
                                <tr key={equipo.id} className="hover:bg-muted/50">
                                    <td className="px-4 py-3 align-middle font-medium">
                                        {equipo.nombre}
                                        <span className="block text-xs font-normal text-muted-foreground">{equipo.integrantes} integrantes</span>
                                    </td>
                                    <td className="px-4 py-3 align-middle">
                                        {equipo.entregado_en ? (
                                            <Badge tono="emerald">Entregado</Badge>
                                        ) : equipo.tiene_documento ? (
                                            <Badge tono="amber">Documento subido, sin entrega final</Badge>
                                        ) : (
                                            <Badge tono="slate">En curso</Badge>
                                        )}
                                    </td>
                                    {evaluacion.modalidad !== 'preguntas' && (
                                        <td className="px-4 py-3 align-middle text-xs">
                                            <Badge
                                                tono={
                                                    equipo.ia_estado === 'lista'
                                                        ? equipo.ia_resuelta
                                                            ? 'emerald'
                                                            : 'amber'
                                                        : equipo.ia_estado === 'procesando'
                                                          ? 'blue'
                                                          : equipo.ia_estado === 'error'
                                                            ? 'amber'
                                                            : 'slate'
                                                }
                                            >
                                                {equipo.ia_estado === 'lista'
                                                    ? equipo.ia_resuelta
                                                        ? 'Resuelta'
                                                        : 'Pendiente de revisar'
                                                    : equipo.ia_estado === 'procesando'
                                                      ? 'Revisando…'
                                                      : equipo.ia_estado === 'error'
                                                        ? 'Con error'
                                                        : 'No solicitada'}
                                            </Badge>
                                        </td>
                                    )}
                                    <td className="px-4 py-3 text-right align-middle font-semibold tabular-nums">
                                        {equipo.nota_grupal === null ? <Badge tono="slate">Sin nota</Badge> : nota(equipo.nota_grupal)}
                                    </td>
                                    {!soloGrupal && (
                                        <td className="px-4 py-3 align-middle text-xs">
                                            Entregadas {equipo.individuales_entregadas}/{equipo.integrantes}
                                            <span className="block text-muted-foreground">
                                                Con nota {equipo.individuales_con_nota}/{equipo.integrantes}
                                            </span>
                                        </td>
                                    )}
                                    <td className="px-4 py-3 text-right align-middle">
                                        <Link className={FORM_PRIMARY} href={ROUTES.docente.evaluacionGrupalEquipo(evaluacion.id, equipo.id)}>
                                            Revisar
                                        </Link>
                                    </td>
                                </tr>
                            ))}
                            {tabla.equipos.length === 0 && (
                                <tr>
                                    <td colSpan={evaluacion.modalidad === 'mixta' ? 6 : 5} className="px-4 py-8 text-center text-muted-foreground">
                                        Todavía no hay equipos. Fórmalos en el paso «Equipos».
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>

            <h3 className="text-sm font-semibold">Notas por estudiante</h3>
            <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
                <table className="w-full min-w-[760px] table-auto text-left text-sm">
                    <caption className="sr-only">Notas de la evaluación grupal</caption>
                    <thead className="border-b border-border bg-muted text-xs uppercase tracking-wide text-muted-foreground">
                        <tr>
                            <th scope="col" className="px-4 py-3">Estudiante</th>
                            <th scope="col" className="px-4 py-3">Equipo</th>
                            <th scope="col" className="px-4 py-3 text-right">
                                Nota del equipo{soloGrupal ? '' : ` (${tabla.evaluacion.ponderacion_grupal}%)`}
                            </th>
                            {!soloGrupal && (
                                <th scope="col" className="px-4 py-3 text-right">
                                    Individual ({100 - tabla.evaluacion.ponderacion_grupal}%)
                                </th>
                            )}
                            <th scope="col" className="px-4 py-3 text-right">Final</th>
                            {!soloGrupal && (
                                <th scope="col" className="px-4 py-3 text-right" title="Promedio que le dieron sus compañeros (1 a 5)">
                                    Compañeros
                                </th>
                            )}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                        {tabla.filas.map((fila) => (
                            <tr key={fila.estudiante_id} className="hover:bg-muted/50">
                                <td className="px-4 py-3 font-medium">{fila.nombre_completo}</td>
                                <td className="px-4 py-3">
                                    {fila.equipo_id ? (
                                        <Link
                                            className="text-primary underline-offset-2 hover:underline"
                                            href={ROUTES.docente.evaluacionGrupalEquipo(evaluacion.id, fila.equipo_id)}
                                        >
                                            {fila.equipo}
                                        </Link>
                                    ) : (
                                        <Badge tono="amber">Sin equipo</Badge>
                                    )}
                                </td>
                                <td className="px-4 py-3 text-right tabular-nums">{nota(fila.nota_grupal)}</td>
                                {!soloGrupal && <td className="px-4 py-3 text-right tabular-nums">{nota(fila.nota_individual)}</td>}
                                <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                    {fila.nota_final === null ? <Badge tono="slate">Pendiente</Badge> : nota(fila.nota_final)}
                                </td>
                                {!soloGrupal && <td className="px-4 py-3 text-right tabular-nums">{nota(fila.valoracion_companeros)}</td>}
                            </tr>
                        ))}
                        {tabla.filas.length === 0 && (
                            <tr>
                                <td colSpan={soloGrupal ? 4 : 6} className="px-4 py-8 text-center text-muted-foreground">
                                    No hay estudiantes inscritos en este paralelo.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="text-sm">
                    {publicadas ? (
                        <p>
                            <Badge tono="emerald">Notas visibles</Badge>{' '}
                            <span className="text-muted-foreground">desde {fechaHora(tabla.evaluacion.calificaciones_publicadas_en)}</span>
                        </p>
                    ) : (
                        <p>
                            <Badge tono="slate">Notas ocultas</Badge>{' '}
                            <span className="text-muted-foreground">Los estudiantes no ven ninguna nota todavía.</span>
                        </p>
                    )}
                </div>
                {publicadas ? (
                    <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => setConfirmarOcultar(true)}>
                        <EyeOff className="size-4" aria-hidden="true" /> Ocultar notas
                    </button>
                ) : (
                    <button
                        type="button"
                        className={FORM_PRIMARY}
                        disabled={ocupado || evaluacion.estado !== 'publicada'}
                        title={evaluacion.estado !== 'publicada' ? 'Publica primero la evaluación' : undefined}
                        onClick={() => void publicar(false)}
                    >
                        <Eye className="size-4" aria-hidden="true" /> Publicar notas a los estudiantes
                    </button>
                )}
            </Card>

            <ConfirmDialog
                abierto={forzar !== null}
                titulo="Hay estudiantes sin nota final"
                textoConfirmar="Publicar de todos modos"
                onConfirmar={() => void publicar(true)}
                onCancelar={() => setForzar(null)}
            >
                {forzar?.pendientes} estudiante(s) todavía no tienen nota final (les falta la nota grupal, la individual o equipo).
                Verán «pendiente» hasta que los califiques. ¿Publicar de todos modos?
            </ConfirmDialog>

            <ConfirmDialog
                abierto={confirmarOcultar}
                titulo="¿Ocultar las calificaciones?"
                textoConfirmar="Sí, ocultar calificaciones"
                procesando={ocupado}
                onConfirmar={() => void ocultar()}
                onCancelar={() => setConfirmarOcultar(false)}
            >
                Los estudiantes dejarán de ver sus notas. Las calificaciones guardadas no se eliminarán y podrás volver a publicarlas cuando corresponda.
            </ConfirmDialog>
        </div>
    );
}
