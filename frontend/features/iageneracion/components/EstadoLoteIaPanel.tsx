'use client';

import { AlertTriangle, CheckCircle2, Clock, Loader2 } from 'lucide-react';

import LinkButton from '@/components/ui/LinkButton';
import { ROUTES } from '@/constants/routes';

import { ETIQUETAS_DIFICULTAD, etiquetaTipo } from '../etiquetas';
import type { ItemLote } from '../hooks/useGeneracionesIaLote';

const TEXTO: Record<ItemLote['estado'], string> = {
    enviando: 'Enviando…',
    pendiente: 'En cola',
    procesando: 'Generando',
    completada: 'Lista para revisar',
    error: 'Con error',
    fallo_envio: 'No se pudo enviar',
};

function Icono({ estado }: { estado: ItemLote['estado'] }) {
    if (estado === 'completada') return <CheckCircle2 className="size-4 text-success" aria-hidden="true" />;
    if (estado === 'error' || estado === 'fallo_envio')
        return <AlertTriangle className="size-4 text-destructive" aria-hidden="true" />;
    if (estado === 'pendiente') return <Clock className="size-4 text-warning" aria-hidden="true" />;
    return <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />;
}

/** Avance de todas las generaciones del envío (una por tipo de pregunta). */
export default function EstadoLoteIaPanel({
    items,
    onReiniciar,
}: {
    items: ItemLote[];
    onReiniciar: () => void;
}) {
    if (items.length === 0) return null;
    const terminado = items.every((i) => !['enviando', 'pendiente', 'procesando'].includes(i.estado));

    return (
        <section
            aria-live="polite"
            className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-6"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-foreground">
                    {terminado ? 'Generación terminada' : 'Generando tus preguntas…'}
                </h2>
                {terminado && (
                    <button
                        type="button"
                        onClick={onReiniciar}
                        className="text-sm font-medium text-primary hover:underline"
                    >
                        Generar más
                    </button>
                )}
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
                Cada tipo se procesa en segundo plano. Puedes revisar cada grupo apenas termine.
            </p>

            <ul className="mt-4 divide-y divide-border rounded-lg border border-border">
                {items.map((item) => (
                    <li key={item.clave} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground">
                                {item.dto.cantidad} × {etiquetaTipo(item.dto.tipo_respuesta)} ·{' '}
                                {ETIQUETAS_DIFICULTAD[item.dto.dificultad]}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                                <Icono estado={item.estado} />
                                {TEXTO[item.estado]}
                                {item.error && <span className="text-destructive"> — {item.error}</span>}
                            </p>
                        </div>
                        {item.estado === 'completada' && item.generacionId !== null && (
                            <LinkButton
                                href={ROUTES.docente.preguntaIAGeneracion(item.generacionId)}
                                variante="primaria"
                            >
                                Revisar preguntas
                            </LinkButton>
                        )}
                    </li>
                ))}
            </ul>
        </section>
    );
}
