'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Copy, Plus } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Badge } from '@/components/ui/Card';
import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

import { ETIQUETA_VENTANA, fechaHora, tipoEvaluacion } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { ItemListaEvaluacionGrupal } from '../types';
import { useAccion } from '../useAccion';
import DuplicarDialog from './DuplicarDialog';

const RUTA_REUTILIZAR = `${ROUTES.docente.evaluacionGrupalNueva}?modo=reutilizar`;

export default function ListaEvaluacionesGrupales() {
    const router = useRouter();
    const { ocupado, ejecutar } = useAccion();
    const { datos: items, error, recargar } = useCargaPanel(
        () => servicio.listar(),
        'No se pudieron cargar las evaluaciones grupales',
    );
    const [base, setBase] = useState<ItemListaEvaluacionGrupal | null>(null);

    const duplicar = async (datos: { titulo: string; paralelo_id: number }) => {
        if (!base) return;
        const copia = await ejecutar(() => servicio.duplicar(base.id, datos), 'No se pudo crear la copia', 'Copia creada como borrador.');
        setBase(null);
        if (copia) router.push(ROUTES.docente.evaluacionGrupalSeccion(copia.evaluacion_grupal_id, 'actividad'));
    };

    if (error) {
        return (
            <Alerta tono="error" titulo="No se pudieron cargar las evaluaciones grupales" accion={<button className={FORM_PRIMARY} onClick={() => void recargar()}>Reintentar</button>}>
                {error}
            </Alerta>
        );
    }
    if (!items) return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando evaluaciones grupales…</p>;

    const acciones = (
        <div className="flex flex-wrap gap-2">
            <Link href={ROUTES.docente.evaluacionGrupalNueva} className={FORM_PRIMARY}>
                <Plus className="size-4" aria-hidden="true" /> Nueva evaluación grupal
            </Link>
            <Link href={RUTA_REUTILIZAR} className={FORM_SECONDARY}>
                <Copy className="size-4" aria-hidden="true" /> Reutilizar una anterior
            </Link>
        </div>
    );

    if (items.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-border bg-card p-10 text-center">
                <p className="text-sm text-muted-foreground">Aún no tienes evaluaciones grupales.</p>
                <div className="mt-4 flex justify-center">{acciones}</div>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {acciones}

            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {items.map((e) => (
                    <li key={e.id} className="flex h-full flex-col rounded-xl border border-border bg-card shadow-sm">
                        <Link
                            href={ROUTES.docente.evaluacionGrupal(e.id)}
                            className="block flex-1 space-y-3 rounded-t-xl p-5 transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-ring"
                        >
                            <div className="flex items-start justify-between gap-2">
                                <h2 className="text-sm font-semibold">{e.titulo}</h2>
                                <Badge tono={e.estado === 'publicada' ? 'emerald' : 'slate'}>
                                    {e.estado === 'publicada' ? ETIQUETA_VENTANA[e.estado_ventana] : 'Borrador'}
                                </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">{[e.materia, e.paralelo].filter(Boolean).join(' · ')}</p>
                            <p className="text-xs font-medium">{tipoEvaluacion(e.modalidad)}</p>
                            <dl className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center text-xs">
                                <div>
                                    <dt className="text-muted-foreground">Equipos</dt>
                                    <dd className="text-base font-semibold tabular-nums">{e.total_equipos}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Entregaron</dt>
                                    <dd className="text-base font-semibold tabular-nums">{e.total_entregas}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Estudiantes</dt>
                                    <dd className="text-base font-semibold tabular-nums">{e.total_estudiantes}</dd>
                                </div>
                            </dl>
                            <p className="text-xs text-muted-foreground">Límite: {fechaHora(e.disponible_hasta)}</p>
                        </Link>
                        <div className="flex gap-2 border-t border-border p-3">
                            <Link href={ROUTES.docente.evaluacionGrupal(e.id)} className={`${FORM_PRIMARY} flex-1`}>
                                {e.estado === 'borrador' ? 'Continuar' : 'Abrir'}
                            </Link>
                            <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => setBase(e)}>
                                <Copy className="size-4" aria-hidden="true" /> Reutilizar
                            </button>
                        </div>
                    </li>
                ))}
            </ul>

            {base && (
                <DuplicarDialog
                    key={base.id}
                    abierto
                    tituloOriginal={base.titulo}
                    paraleloActual={base.paralelo_id}
                    procesando={ocupado}
                    onConfirmar={(datos) => void duplicar(datos)}
                    onCancelar={() => setBase(null)}
                />
            )}
        </div>
    );
}
