'use client';

import Link from 'next/link';

import Alerta from '@/components/ui/Alerta';
import { Badge } from '@/components/ui/Card';
import { FORM_PRIMARY } from '@/components/ui/form-styles';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';
import { ROUTES } from '@/constants/routes';

import {
    ETIQUETA_VENTANA,
    EXAMEN_GRUPAL_PRESENCIAL_VISIBLE,
    fechaHora,
    nota,
    tipoEvaluacion,
} from '../formato';
import { estudianteGrupalService } from '../services/estudiante-grupal.service';
import type { ItemListaEstudiante } from '../types';

function estadoDe(item: ItemListaEstudiante): { texto: string; tono: 'amber' | 'emerald' | 'slate' | 'blue' } {
    if (item.calificaciones_publicadas) return { texto: 'Con calificación', tono: 'emerald' };
    if (!item.equipo) return { texto: 'Sin equipo asignado', tono: 'amber' };
    if (item.estado_ventana === 'cerrada') return { texto: 'Cerrada', tono: 'slate' };
    if (item.estado_ventana === 'proxima') return { texto: 'Próximamente', tono: 'blue' };
    if (item.entregado) return { texto: 'Entregado', tono: 'emerald' };
    return { texto: 'En curso', tono: 'blue' };
}

export default function ListaEstudianteGrupal() {
    const { datos, cargando, error, recargar } = useCargaPanel(
        () => estudianteGrupalService.listar(),
        'No se pudieron cargar tus evaluaciones grupales',
    );

    if (cargando && !datos) return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando…</p>;
    if (error) {
        return (
            <Alerta tono="error" titulo="No se pudieron cargar tus evaluaciones grupales" accion={<button className={FORM_PRIMARY} onClick={() => void recargar()}>Reintentar</button>}>
                {error}
            </Alerta>
        );
    }
    const evaluacionesVisibles = (datos ?? []).filter(
        (item) => EXAMEN_GRUPAL_PRESENCIAL_VISIBLE || item.formato !== 'presencial',
    );
    if (!datos || evaluacionesVisibles.length === 0) {
        return (
            <p className="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground">
                No tienes evaluaciones grupales asignadas por ahora.
            </p>
        );
    }

    return (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {evaluacionesVisibles.map((item) => {
                const estado = estadoDe(item);
                return (
                    <li key={item.id}>
                        <Link
                            href={item.formato === 'presencial'
                                ? ROUTES.estudiante.evaluacionPresencialGrupal(item.id)
                                : ROUTES.estudiante.evaluacionGrupal(item.id)}
                            className="block h-full space-y-3 rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <h2 className="text-sm font-semibold">{item.titulo}</h2>
                                <Badge tono={estado.tono}>{estado.texto}</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">{[item.materia, item.paralelo].filter(Boolean).join(' · ')}</p>
                            <p className="text-xs">{tipoEvaluacion(item.modalidad)}</p>
                            <p className="text-xs text-muted-foreground">
                                Equipo: <span className="font-medium text-foreground">{item.equipo?.nombre ?? 'sin asignar'}</span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                                {ETIQUETA_VENTANA[item.estado_ventana]} · Límite: {fechaHora(item.disponible_hasta)}
                            </p>
                            {item.nota_final !== null && (
                                <p className="border-t border-border pt-3 text-sm">
                                    Calificación final: <strong className="tabular-nums">{nota(item.nota_final)}</strong> / 100
                                </p>
                            )}
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}
