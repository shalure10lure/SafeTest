'use client';

import Link from 'next/link';
import { Plus } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Badge } from '@/components/ui/Card';
import { FORM_PRIMARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

import { ETIQUETA_MODALIDAD, ETIQUETA_VENTANA, fechaHora } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';

export default function ListaEvaluacionesGrupales() {
    const { datos: items, error, recargar } = useCargaPanel(
        () => servicio.listar(),
        'No se pudieron cargar las evaluaciones grupales',
    );

    if (error) {
        return (
            <Alerta tono="error" titulo="No se pudieron cargar las evaluaciones grupales" accion={<button className={FORM_PRIMARY} onClick={() => void recargar()}>Reintentar</button>}>
                {error}
            </Alerta>
        );
    }
    if (!items) return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando evaluaciones grupales…</p>;

    if (items.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
                <p className="text-sm text-muted-foreground">Aún no tienes evaluaciones grupales.</p>
                <Link href={ROUTES.docente.evaluacionGrupalNueva} className={`${FORM_PRIMARY} mt-4`}>
                    <Plus className="size-4" aria-hidden="true" /> Crear la primera
                </Link>
            </div>
        );
    }

    return (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((e) => (
                <li key={e.id}>
                    <Link
                        href={ROUTES.docente.evaluacionGrupal(e.id)}
                        className="block h-full space-y-3 rounded-xl border border-border bg-card p-5 shadow-sm transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                    >
                        <div className="flex items-start justify-between gap-2">
                            <h2 className="text-sm font-semibold">{e.titulo}</h2>
                            <Badge tono={e.estado === 'publicada' ? 'emerald' : 'slate'}>
                                {e.estado === 'publicada' ? ETIQUETA_VENTANA[e.estado_ventana] : 'Borrador'}
                            </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            {[e.materia, e.paralelo].filter(Boolean).join(' · ')}
                        </p>
                        <p className="text-xs">{ETIQUETA_MODALIDAD[e.modalidad]}</p>
                        <dl className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center text-xs">
                            <div>
                                <dt className="text-muted-foreground">Equipos</dt>
                                <dd className="text-base font-semibold tabular-nums">{e.total_equipos}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Entregas</dt>
                                <dd className="text-base font-semibold tabular-nums">{e.total_entregas}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Estudiantes</dt>
                                <dd className="text-base font-semibold tabular-nums">{e.total_estudiantes}</dd>
                            </div>
                        </dl>
                        <p className="text-xs text-muted-foreground">Límite: {fechaHora(e.disponible_hasta)}</p>
                    </Link>
                </li>
            ))}
        </ul>
    );
}
