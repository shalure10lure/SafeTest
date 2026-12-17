import Alerta from '@/components/ui/Alerta';
import { FORM_SECONDARY } from '@/components/ui/form-styles';

import { fechaHora } from '../formato';

export interface EntradaActividad {
    id: number;
    estudiante: string | null;
    tipo?: string;
    detalle?: string | null;
    fecha?: string | null;
}

const ETIQUETA_TIPO: Record<string, string> = {
    tarea_creada: 'creó una tarea',
    tarea_actualizada: 'actualizó una tarea',
    respuesta_guardada: 'guardó una respuesta',
    entrega_subida: 'subió el documento',
    valoracion_enviada: 'envió su valoración',
    entrega_final: 'hizo la entrega final',
    entrega_reabierta: 'reabrió la entrega',
};

/** Solo actividades reales: sin texto de acción no hay nada que mostrar, así que no se dibuja el elemento. */
export function actividadesValidas(actividad: EntradaActividad[] | null | undefined) {
    return (actividad ?? []).flatMap((a) => {
        const detalle = a.detalle?.trim();
        const accion = detalle ? detalle.charAt(0).toLowerCase() + detalle.slice(1) : (ETIQUETA_TIPO[a.tipo ?? ''] ?? '');
        return accion ? [{ id: a.id, usuario: a.estudiante?.trim() || 'Sistema', accion, fecha: a.fecha ?? null }] : [];
    });
}

export default function HistorialActividad({
    actividad,
    error,
    onReintentar,
}: {
    actividad: EntradaActividad[] | null | undefined;
    error?: string | null;
    onReintentar?: () => void;
}) {
    const items = actividadesValidas(actividad);
    return (
        <details>
            <summary className="cursor-pointer text-sm font-semibold">Historial de actividad ({items.length})</summary>
            <p className="mt-1 text-xs text-muted-foreground">Evidencia de participación, no una nota: más acciones no significa mejor trabajo.</p>
            {error ? (
                <div className="mt-2">
                    <Alerta tono="error" titulo="No se pudo cargar el historial de actividad">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <span>{error}</span>
                            {onReintentar && (
                                <button type="button" className={FORM_SECONDARY} onClick={onReintentar}>
                                    Reintentar
                                </button>
                            )}
                        </div>
                    </Alerta>
                </div>
            ) : items.length === 0 ? (
                <p className="mt-2 rounded-lg bg-muted/40 px-3 py-4 text-sm text-muted-foreground">Aún no hay actividad registrada.</p>
            ) : (
                <ol className="mt-2 max-h-96 divide-y divide-border overflow-y-auto">
                    {items.map((a) => (
                        <li key={a.id} className="py-2 text-sm">
                            <span className="font-medium">{a.usuario}</span> {a.accion}
                            {a.fecha && <span className="block text-xs text-muted-foreground">{fechaHora(a.fecha)}</span>}
                        </li>
                    ))}
                </ol>
            )}
        </details>
    );
}
