'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Copy, Trash2 } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import BotonVolver from '@/components/ui/BotonVolver';
import { Badge } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_SECONDARY } from '@/components/ui/form-styles';
import { ROUTES } from '@/constants/routes';
import PasosEvaluacion from '@/features/evaluaciones/components/PasosEvaluacion';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';
import { cn } from '@/lib/utils';

import {
    ETIQUETA_VENTANA,
    EXAMEN_GRUPAL_PRESENCIAL_VISIBLE,
    fechaHora,
    nombrePasoActividad,
    tipoEvaluacion,
} from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DatosDuplicacionGrupal, DetalleEvaluacionGrupal, SeccionGrupal } from '../types';
import { useAccion, useDuplicarEvaluacionGrupal } from '../useAccion';
import DuplicarDialog from './DuplicarDialog';

/** Pasos del asistente mientras la evaluación es borrador. El paso 2 se llama según lo que se evalúa. */
export const pasosGrupal = (modalidad: DetalleEvaluacionGrupal['modalidad']): string[] => [
    'Información',
    nombrePasoActividad(modalidad),
    'Equipos',
    'Configuración',
    'Resumen',
];
export const SECCION_DEL_PASO: SeccionGrupal[] = ['informacion', 'actividad', 'equipos', 'configuracion', 'resumen'];

export const rutaPasoGrupal = (id: number, paso: number): string =>
    ROUTES.docente.evaluacionGrupalSeccion(id, SECCION_DEL_PASO[paso - 1] as SeccionGrupal);

const ACCESOS_PUBLICADA: { seccion: SeccionGrupal; etiqueta: string }[] = [
    { seccion: 'resultados', etiqueta: 'Resultados' },
    { seccion: 'equipos', etiqueta: 'Equipos' },
    { seccion: 'resumen', etiqueta: 'Resumen' },
];
const EDITAR_PUBLICADA: { seccion: SeccionGrupal; etiqueta: string }[] = [
    { seccion: 'informacion', etiqueta: 'Información' },
    { seccion: 'actividad', etiqueta: 'Actividad' },
    { seccion: 'configuracion', etiqueta: 'Configuración' },
];

interface Props {
    id: number;
    actual: SeccionGrupal;
    children: (evaluacion: DetalleEvaluacionGrupal, actualizar: (nueva: DetalleEvaluacionGrupal) => void) => ReactNode;
}

/**
 * Marco común de todas las pantallas de una evaluación grupal.
 * Borrador: asistente de pasos. Publicada: barra de secciones (Resultados,
 * Equipos, Resumen) y, aparte, los accesos para editar con aviso a los estudiantes.
 */
export default function MarcoEvaluacionGrupal({ id, actual, children }: Props) {
    const router = useRouter();
    const { ocupado, ejecutar } = useAccion();
    const duplicarEvaluacion = useDuplicarEvaluacionGrupal(ejecutar);
    const { datos: cargada, error } = useCargaPanel(() => servicio.obtener(id), 'No se pudo cargar la evaluación', id);
    const [local, setLocal] = useState<DetalleEvaluacionGrupal | null>(null);
    const [confirmarBorrado, setConfirmarBorrado] = useState(false);
    const [duplicando, setDuplicando] = useState(false);
    const evaluacion = local && local.id === id ? local : cargada;
    const [indicadores, setIndicadores] = useState<{ equipos: number; entregas: number; calificados: number } | null>(null);
    const publicadaCargada = evaluacion?.estado === 'publicada' &&
        (EXAMEN_GRUPAL_PRESENCIAL_VISIBLE || evaluacion.formato !== 'presencial');

    // Indicadores informativos: si fallan, la cabecera se muestra igual sin ellos.
    useEffect(() => {
        if (!publicadaCargada) return;
        let activo = true;
        servicio
            .tabla(id)
            .then((r) => {
                if (!activo) return;
                const lista = r.equipos ?? [];
                setIndicadores({
                    equipos: lista.length,
                    entregas: lista.filter((e) => e.entregado_en).length,
                    calificados: lista.filter((e) => e.nota_grupal !== null && e.nota_grupal !== undefined).length,
                });
            })
            .catch(() => activo && setIndicadores(null));
        return () => {
            activo = false;
        };
    }, [id, publicadaCargada]);

    const eliminar = async () => {
        setConfirmarBorrado(false);
        const resultado = await ejecutar(() => servicio.eliminar(id).then(() => true), 'No se pudo eliminar', 'Evaluación eliminada.');
        if (resultado) router.push(ROUTES.docente.evaluacionesGrupales);
    };

    const duplicar = async (datos: DatosDuplicacionGrupal) => {
        await duplicarEvaluacion(id, datos);
        setDuplicando(false);
    };

    if (error && !evaluacion) {
        return (
            <div className="space-y-4">
                <BotonVolver href={ROUTES.docente.evaluacionesGrupales}>Volver a evaluaciones grupales</BotonVolver>
                <Alerta tono="error" titulo="No se pudo cargar la evaluación">
                    {error}
                </Alerta>
            </div>
        );
    }
    if (!evaluacion) return <p className="text-sm text-muted-foreground" aria-live="polite">Cargando evaluación…</p>;
    if (!EXAMEN_GRUPAL_PRESENCIAL_VISIBLE && evaluacion.formato === 'presencial') {
        return (
            <div className="space-y-4">
                <BotonVolver href={ROUTES.docente.evaluacionesGrupales}>Volver a evaluaciones grupales</BotonVolver>
                <Alerta tono="info" titulo="Esta evaluación no está disponible">
                    El acceso a esta evaluación está oculto en la interfaz.
                </Alerta>
            </div>
        );
    }

    const esBorrador = evaluacion.estado === 'borrador';
    const pasoActual = SECCION_DEL_PASO.indexOf(actual) + 1;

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
                        <Badge tono={esBorrador ? 'slate' : 'emerald'}>{esBorrador ? 'Borrador' : ETIQUETA_VENTANA[evaluacion.estado_ventana]}</Badge>
                        <Badge tono="blue">{tipoEvaluacion(evaluacion.modalidad)}</Badge>
                        <span className="text-muted-foreground">Límite: {fechaHora(evaluacion.disponible_hasta)}</span>
                    </div>
                    {!esBorrador && indicadores && (
                        <dl className="mt-3 flex flex-wrap gap-2 text-xs" aria-label="Indicadores de la evaluación">
                            <Indicador etiqueta="Equipos" valor={indicadores.equipos} />
                            <Indicador etiqueta="Entregas realizadas" valor={`${indicadores.entregas}/${indicadores.equipos}`} />
                            <Indicador etiqueta="Equipos calificados" valor={`${indicadores.calificados}/${indicadores.equipos}`} />
                        </dl>
                    )}
                </div>
                <div className="flex flex-wrap gap-2">
                    <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => setDuplicando(true)}>
                        <Copy className="size-4" aria-hidden="true" /> Reutilizar
                    </button>
                    <button
                        type="button"
                        className={FORM_SECONDARY}
                        disabled={evaluacion.tiene_trabajo || ocupado}
                        title={evaluacion.tiene_trabajo ? 'Ya tiene trabajo de estudiantes' : undefined}
                        onClick={() => setConfirmarBorrado(true)}
                    >
                        <Trash2 className="size-4 text-destructive" aria-hidden="true" /> Eliminar
                    </button>
                </div>
            </header>

            {esBorrador ? (
                <PasosEvaluacion
                    pasoActual={pasoActual > 0 ? pasoActual : 5}
                    examenId={id}
                    pasos={pasosGrupal(evaluacion.modalidad)}
                    rutaPaso={rutaPasoGrupal}
                    etiqueta="Pasos para crear la evaluación grupal"
                />
            ) : (
                <nav aria-label="Secciones de la evaluación" className="space-y-2 rounded-xl border border-border bg-card p-2 shadow-sm">
                    <div className="flex flex-wrap items-center gap-2">
                        {ACCESOS_PUBLICADA.map((a) => (
                            <EnlaceSeccion key={a.seccion} id={id} seccion={a.seccion} etiqueta={a.etiqueta} activo={actual === a.seccion} />
                        ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-2">
                        <span className="px-2 text-xs text-muted-foreground">Administrar (corregir exige indicar el motivo y avisa a los estudiantes):</span>
                        {EDITAR_PUBLICADA.map((a) => (
                            <EnlaceSeccion key={a.seccion} id={id} seccion={a.seccion} etiqueta={a.etiqueta} activo={actual === a.seccion} pequeno />
                        ))}
                    </div>
                </nav>
            )}

            <div>{children(evaluacion, setLocal)}</div>

            <DuplicarDialog
                key={duplicando ? 'abierto' : 'cerrado'}
                abierto={duplicando}
                tituloOriginal={evaluacion.titulo}
                paraleloActual={evaluacion.paralelo_id}
                procesando={ocupado}
                onConfirmar={(datos) => void duplicar(datos)}
                onCancelar={() => setDuplicando(false)}
            />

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

function EnlaceSeccion({
    id,
    seccion,
    etiqueta,
    activo,
    pequeno = false,
}: {
    id: number;
    seccion: SeccionGrupal;
    etiqueta: string;
    activo: boolean;
    pequeno?: boolean;
}) {
    return (
        <Link
            href={ROUTES.docente.evaluacionGrupalSeccion(id, seccion)}
            aria-current={activo ? 'page' : undefined}
            className={cn(
                'rounded-lg px-3 py-1.5 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                pequeno ? 'text-xs' : 'text-sm',
                activo ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-200' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
        >
            {etiqueta}
        </Link>
    );
}

function Indicador({ etiqueta, valor }: { etiqueta: string; valor: string | number }) {
    return (
        <div className="rounded-lg border border-border bg-card px-3 py-1.5">
            <dt className="text-muted-foreground">{etiqueta}</dt>
            <dd className="text-sm font-semibold">{valor}</dd>
        </div>
    );
}
