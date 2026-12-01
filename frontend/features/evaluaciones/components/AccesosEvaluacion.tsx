'use client';

import Link from 'next/link';

import { cn } from '@/lib/utils';

import { useEvaluacion } from '../hooks/useEvaluacion';

type Seccion = 'seguridad' | 'resultados';

const ENLACES: { clave: string; etiqueta: string; ruta: string; soloBorrador: boolean }[] = [
    { clave: 'info', etiqueta: 'Información', ruta: 'editar', soloBorrador: true },
    { clave: 'preguntas', etiqueta: 'Preguntas', ruta: 'preguntas', soloBorrador: true },
    { clave: 'configuracion', etiqueta: 'Configuración', ruta: 'configuracion', soloBorrador: true },
    { clave: 'asignacion', etiqueta: 'Asignación', ruta: 'asignacion', soloBorrador: true },
    { clave: 'resumen', etiqueta: 'Resumen', ruta: 'resumen', soloBorrador: true },
    { clave: 'seguridad', etiqueta: 'Seguridad', ruta: 'seguridad', soloBorrador: false },
    { clave: 'resultados', etiqueta: 'Resultados', ruta: 'calificaciones', soloBorrador: false },
];

/**
 * Barra de accesos entre las secciones de una evaluación (información,
 * preguntas, configuración, seguridad, resultados…). Evita volver atrás
 * varias veces. Los pasos de edición solo aparecen mientras es borrador.
 */
export default function AccesosEvaluacion({
    examenId,
    actual,
}: {
    examenId: number;
    actual: Seccion;
}) {
    const { evaluacion } = useEvaluacion(examenId);
    const esBorrador = evaluacion?.estado === 'borrador';

    return (
        <nav
            aria-label="Secciones de la evaluación"
            className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-2 shadow-sm"
        >
            {ENLACES.filter((enlace) => !enlace.soloBorrador || esBorrador).map((enlace) => {
                const activo = enlace.clave === actual;

                return (
                    <Link
                        key={enlace.clave}
                        href={`/docente/evaluaciones/${examenId}/${enlace.ruta}`}
                        aria-current={activo ? 'page' : undefined}
                        className={cn(
                            'rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring',
                            activo
                                ? 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-200'
                                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )}
                    >
                        {enlace.etiqueta}
                    </Link>
                );
            })}
        </nav>
    );
}
