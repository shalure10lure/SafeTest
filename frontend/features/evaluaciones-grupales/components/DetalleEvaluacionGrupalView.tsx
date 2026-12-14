'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Trash2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import BotonVolver from '@/components/ui/BotonVolver';
import { Badge } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import { describirError } from '@/lib/mensajes';
import { cn } from '@/lib/utils';

import { ETIQUETA_MODALIDAD, ETIQUETA_VENTANA, fechaHora } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal } from '../types';
import { useAccion } from '../useAccion';
import FormularioEvaluacionGrupal from './FormularioEvaluacionGrupal';
import PestanaCalificaciones from './PestanaCalificaciones';
import PestanaEquipos from './PestanaEquipos';
import PestanaPreguntas from './PestanaPreguntas';
import PestanaPreparacion from './PestanaPreparacion';

type Pestana = 'preparacion' | 'configuracion' | 'preguntas' | 'equipos' | 'calificaciones';

const PESTANAS: { id: Pestana; etiqueta: string }[] = [
    { id: 'preparacion', etiqueta: 'Preparación' },
    { id: 'configuracion', etiqueta: 'Configuración' },
    { id: 'preguntas', etiqueta: 'Preguntas' },
    { id: 'equipos', etiqueta: 'Equipos' },
    { id: 'calificaciones', etiqueta: 'Seguimiento y notas' },
];

export default function DetalleEvaluacionGrupalView({ id }: { id: number }) {
    const router = useRouter();
    const parametros = useSearchParams();
    const { ocupado, ejecutar } = useAccion();
    const [evaluacion, setEvaluacion] = useState<DetalleEvaluacionGrupal | null>(null);
    const [error, setError] = useState('');
    const [confirmarBorrado, setConfirmarBorrado] = useState(false);

    const pedida = parametros.get('tab');
    const pestana: Pestana = PESTANAS.some((p) => p.id === pedida) ? (pedida as Pestana) : 'preparacion';

    const irA = useCallback(
        (destino: Pestana) => router.replace(`${ROUTES.docente.evaluacionGrupal(id)}?tab=${destino}`, { scroll: false }),
        [router, id],
    );

    useEffect(() => {
        servicio
            .obtener(id)
            .then(setEvaluacion)
            .catch((e) => setError(describirError(e, 'No se pudo cargar la evaluación').detalle));
    }, [id]);

    const pestanasVisibles = useMemo(
        () => PESTANAS.filter((p) => p.id !== 'preguntas' || (evaluacion && evaluacion.modalidad !== 'documento')),
        [evaluacion],
    );

    const eliminar = async () => {
        setConfirmarBorrado(false);
        const resultado = await ejecutar(() => servicio.eliminar(id).then(() => true), 'No se pudo eliminar', 'Evaluación eliminada.');
        if (resultado) router.push(ROUTES.docente.evaluacionesGrupales);
    };

    if (error) return <Alerta tono="error" titulo="No se pudo cargar la evaluación">{error}</Alerta>;
    if (!evaluacion) return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando evaluación…</p>;

    return (
        <div className="space-y-5">
            <BotonVolver href={ROUTES.docente.evaluacionesGrupales}>Volver a evaluaciones grupales</BotonVolver>

            <header className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{evaluacion.titulo}</h1>
                    <p className="mt-1 text-sm text-muted-foreground">
                        {[evaluacion.materia, evaluacion.paralelo, evaluacion.periodo].filter(Boolean).join(' · ')}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <Badge tono={evaluacion.estado === 'publicada' ? 'emerald' : 'slate'}>
                            {evaluacion.estado === 'publicada' ? ETIQUETA_VENTANA[evaluacion.estado_ventana] : 'Borrador'}
                        </Badge>
                        <Badge tono="blue">{ETIQUETA_MODALIDAD[evaluacion.modalidad]}</Badge>
                        <span className="text-muted-foreground">Límite: {fechaHora(evaluacion.disponible_hasta)}</span>
                    </div>
                </div>
                <button
                    type="button"
                    className={FORM_SECONDARY}
                    disabled={evaluacion.tiene_trabajo || ocupado}
                    title={evaluacion.tiene_trabajo ? 'Ya tiene trabajo de estudiantes' : undefined}
                    onClick={() => setConfirmarBorrado(true)}
                >
                    <Trash2 className="size-4 text-destructive" aria-hidden="true" /> Eliminar
                </button>
            </header>

            <div role="tablist" aria-label="Secciones de la evaluación" className="flex flex-wrap gap-1 rounded-lg border border-border bg-card p-1">
                {pestanasVisibles.map((p) => (
                    <button
                        key={p.id}
                        type="button"
                        role="tab"
                        aria-selected={pestana === p.id}
                        onClick={() => irA(p.id)}
                        className={cn(
                            'min-h-10 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                            pestana === p.id ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {p.etiqueta}
                    </button>
                ))}
            </div>

            <div role="tabpanel">
                {pestana === 'preparacion' && (
                    <PestanaPreparacion evaluacion={evaluacion} onCambio={setEvaluacion} onIrA={irA} />
                )}
                {pestana === 'configuracion' && (
                    <FormularioEvaluacionGrupal
                        key={JSON.stringify([evaluacion.modalidad, evaluacion.integrantes_por_equipo])}
                        inicial={{
                            titulo: evaluacion.titulo,
                            descripcion: evaluacion.descripcion,
                            instrucciones: evaluacion.instrucciones,
                            rubrica: evaluacion.rubrica,
                            modalidad: evaluacion.modalidad,
                            modo_respuesta: evaluacion.modo_respuesta,
                            integrantes_por_equipo: evaluacion.integrantes_por_equipo,
                            ver_otros_equipos: evaluacion.ver_otros_equipos,
                            evaluacion_pares: evaluacion.evaluacion_pares,
                            ponderacion_grupal: evaluacion.ponderacion_grupal,
                            disponible_desde: evaluacion.disponible_desde,
                            disponible_hasta: evaluacion.disponible_hasta,
                        }}
                        textoBoton="Guardar cambios"
                        ocupado={ocupado}
                        onGuardar={async (datos) => {
                            const nueva = await ejecutar(
                                () => servicio.actualizar(id, datos),
                                'No se pudieron guardar los cambios',
                                'Cambios guardados.',
                            );
                            if (nueva) setEvaluacion(nueva);
                        }}
                    />
                )}
                {pestana === 'preguntas' && <PestanaPreguntas evaluacion={evaluacion} onCambio={setEvaluacion} />}
                {pestana === 'equipos' && <PestanaEquipos evaluacion={evaluacion} onCambio={setEvaluacion} />}
                {pestana === 'calificaciones' && <PestanaCalificaciones evaluacion={evaluacion} />}
            </div>

            <ConfirmDialog
                abierto={confirmarBorrado}
                titulo="Eliminar evaluación"
                textoConfirmar="Eliminar"
                varianteConfirmar="destructiva"
                procesando={ocupado}
                onConfirmar={() => void eliminar()}
                onCancelar={() => setConfirmarBorrado(false)}
            >
                Se eliminarán también sus equipos y preguntas. Esta acción no se puede deshacer.
            </ConfirmDialog>
        </div>
    );
}
