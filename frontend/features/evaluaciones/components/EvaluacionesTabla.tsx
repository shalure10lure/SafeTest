import { Badge, type Tono } from '@/components/ui/Card';
import LinkButton from '@/components/ui/LinkButton';
import { ROUTES } from '@/constants/routes';
import type { EstadoExamen, Evaluacion } from '../types';
import AccionesExtraEvaluacion from './AccionesExtraEvaluacion';
import AccionResultadosEvaluacion from './AccionResultadosEvaluacion';

const ESTADOS: Record<EstadoExamen, { label: string; tono: Tono }> = {
    publicado: { label: 'Publicada', tono: 'blue' },
    borrador: { label: 'Borrador', tono: 'slate' },
};

const MESES = [
    'ene', 'feb', 'mar', 'abr', 'may', 'jun',
    'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

/** "2026-09-20T12:00:00Z" -> "20 sep 2026, 08:00" (hora local del navegador). */
function formatearFecha(iso: string | null): string {
    if (!iso) return '—';

    const fecha = new Date(iso);
    const hora = String(fecha.getHours()).padStart(2, '0');
    const minutos = String(fecha.getMinutes()).padStart(2, '0');

    return `${fecha.getDate()} ${MESES[fecha.getMonth()]} ${fecha.getFullYear()}, ${hora}:${minutos}`;
}

const ENCABEZADOS = [
    { texto: 'Evaluación', centrado: false },
    { texto: 'Materia', centrado: false },
    { texto: 'Paralelo', centrado: false },
    { texto: 'Estado', centrado: false },
    { texto: 'Fecha', centrado: false },
    { texto: 'Preguntas', centrado: true },
    { texto: 'Inscritos', centrado: true },
    { texto: 'Acciones', centrado: false },
];

export default function EvaluacionesTabla({
    evaluaciones,
    onCambio,
}: {
    evaluaciones: Evaluacion[];
    /** Se llama cuando una acción cambia datos (ej. ampliar tiempo) para recargar la lista. */
    onCambio?: () => void;
}) {
    return (
        <div className="@container min-w-0 rounded-xl border border-border bg-card shadow-sm">
            <table className="block w-full text-left text-sm @min-[900px]:table">
                <thead className="hidden @min-[900px]:table-header-group">
                    <tr>
                        {ENCABEZADOS.map((columna) => (
                            <th
                                key={columna.texto}
                                scope="col"
                                className={`px-4 py-3 text-[11px] font-semibold tracking-wider text-slate-400 uppercase ${columna.centrado ? 'text-center' : ''
                                    }`}
                            >
                                {columna.texto}
                            </th>
                        ))}
                    </tr>
                </thead>

                <tbody className="block @min-[900px]:table-row-group">
                    {evaluaciones.map((evaluacion) => {
                        const estado = ESTADOS[evaluacion.estado];

                        return (
                            <tr key={evaluacion.examen_id} className="grid min-w-0 gap-1 border-b border-border p-3 last:border-b-0 @min-[480px]:grid-cols-2 @min-[900px]:table-row @min-[900px]:border-b-0 @min-[900px]:border-t @min-[900px]:p-0">
                                <td className="min-w-0 break-words px-1 py-1 @min-[900px]:px-3 @min-[900px]:py-3 font-medium text-slate-900 dark:text-slate-100 @min-[480px]:col-span-2"><span aria-hidden="true" className="mb-1 block text-[11px] font-medium text-muted-foreground @min-[900px]:hidden">Evaluación</span>
                                    {evaluacion.titulo ?? 'Sin título'}
                                </td>

                                <td className="min-w-0 break-words px-1 py-1 @min-[900px]:px-3 @min-[900px]:py-3 text-xs text-slate-500 dark:text-slate-400"><span aria-hidden="true" className="mb-1 block text-[11px] font-medium text-muted-foreground @min-[900px]:hidden">Materia</span>
                                    {evaluacion.materia?.nombre ?? '—'}
                                </td>

                                <td className="min-w-0 break-words px-1 py-1 @min-[900px]:px-3 @min-[900px]:py-3"><span aria-hidden="true" className="mb-1 block text-[11px] font-medium text-muted-foreground @min-[900px]:hidden">Paralelo</span>
                                    <div className="flex flex-wrap gap-1">
                                        {evaluacion.paralelos.map((paralelo) => (
                                            <span
                                                key={paralelo.paralelo_id}
                                                className="rounded bg-blue-100 dark:bg-blue-900/50 px-2 py-0.5 text-xs font-semibold text-blue-700 dark:text-blue-300"
                                            >
                                                {paralelo.nombre_paralelo}
                                            </span>
                                        ))}
                                    </div>
                                </td>

                                <td className="min-w-0 break-words px-1 py-1 @min-[900px]:px-3 @min-[900px]:py-3"><span aria-hidden="true" className="mb-1 block text-[11px] font-medium text-muted-foreground @min-[900px]:hidden">Estado</span>
                                    <Badge tono={estado.tono}>{estado.label}</Badge>
                                </td>

                                <td className="min-w-0 break-words px-1 py-1 @min-[900px]:px-3 @min-[900px]:py-3 text-xs  text-slate-500 dark:text-slate-400"><span aria-hidden="true" className="mb-1 block text-[11px] font-medium text-muted-foreground @min-[900px]:hidden">Fecha</span>
                                    {formatearFecha(evaluacion.fecha)}
                                </td>

                                <td className="min-w-0 break-words px-1 py-1 @min-[900px]:px-3 @min-[900px]:py-3 @min-[900px]:text-center text-slate-600 dark:text-slate-400 tabular-nums"><span aria-hidden="true" className="mb-1 block text-[11px] font-medium text-muted-foreground @min-[900px]:hidden">Preguntas</span>
                                    {evaluacion.total_preguntas}
                                </td>

                                <td className="min-w-0 break-words px-1 py-1 @min-[900px]:px-3 @min-[900px]:py-3 @min-[900px]:text-center text-slate-600 dark:text-slate-400 tabular-nums"><span aria-hidden="true" className="mb-1 block text-[11px] font-medium text-muted-foreground @min-[900px]:hidden">Inscritos</span>
                                    {evaluacion.total_inscritos > 0
                                        ? evaluacion.total_inscritos
                                        : '—'}
                                </td>

                                <td className="min-w-0 break-words px-1 py-1 @min-[900px]:px-3 @min-[900px]:py-3 @min-[480px]:col-span-2"><span aria-hidden="true" className="mb-1 block text-[11px] font-medium text-muted-foreground @min-[900px]:hidden">Acciones</span>
                                    <div className="flex flex-wrap gap-2">
                                        <LinkButton
                                            href={ROUTES.docente.evaluacionEditar(
                                                evaluacion.examen_id,
                                            )}
                                            variante="suave"
                                            disponible={evaluacion.estado === 'borrador'}
                                            title="Las evaluaciones publicadas no se pueden editar"
                                            className="min-h-10 px-3 text-xs"
                                        >
                                            Editar
                                        </LinkButton>



                                        <LinkButton
                                            href={ROUTES.docente.evaluacionResumen(
                                                evaluacion.examen_id,
                                            )}
                                            variante={
                                                evaluacion.estado === 'borrador'
                                                    ? 'primaria'
                                                    : 'suave'
                                            }
                                            className="min-h-10 px-3 text-xs"
                                        >
                                            {evaluacion.estado === 'borrador'
                                                ? 'Publicar'
                                                : 'Ver resumen'}
                                        </LinkButton>
                                        <AccionResultadosEvaluacion
                                            examenId={evaluacion.examen_id}
                                            estado={evaluacion.estado}
                                        />
                                        <AccionesExtraEvaluacion
                                            evaluacion={evaluacion}
                                            onCambio={onCambio}
                                        />

                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

