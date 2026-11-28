'use client';

import Link from 'next/link';
import {
    AlignLeft,
    ArrowRight,
    CalendarDays,
    LayoutGrid,
    RefreshCw,
    User,
    type LucideIcon,
} from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import { useResumenAcademico } from '../hooks/useResumenAcademico';

/** "2026-II" -> "2026 – II" */
function formatoPeriodo(gestion: string): string {
    return gestion.replace(/\s*[-–]\s*/, ' – ');
}

function pluralizar(cantidad: number, singular: string, plural: string) {
    return `${cantidad} ${cantidad === 1 ? singular : plural}`;
}

function TarjetaGestion({
    href,
    icono: Icono,
    valor,
    titulo,
    detalle,
}: {
    href: string;
    icono: LucideIcon;
    valor: number;
    titulo: string;
    detalle: string;
}) {
    return (
        <Link
            href={href}
            className="group block rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-ring focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
            <div className="flex items-start justify-between">
                <span className="flex size-9 items-center justify-center rounded-lg bg-secondary text-primary">
                    <Icono className="size-4" aria-hidden="true" />
                </span>
                <ArrowRight
                    className="size-4 text-muted-foreground transition-colors group-hover:text-primary"
                    aria-hidden="true"
                />
            </div>
            <p className="mt-4 text-3xl font-bold text-foreground tabular-nums">
                {valor}
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">{titulo}</p>
            <p className="text-xs text-muted-foreground">{detalle}</p>
        </Link>
    );
}

function Esqueleto() {
    return (
        <div className="@container min-w-0 space-y-5" role="status" aria-label="Cargando gestión académica">
            <div className="grid gap-3 @min-[440px]:grid-cols-2 @min-[880px]:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                    <Card key={i} className="h-36 motion-safe:animate-pulse bg-muted" />
                ))}
            </div>
            <Card className="h-56 motion-safe:animate-pulse bg-muted" />
        </div>
    );
}

/** Pantalla "Gestión académica": un vistazo a tus materias, periodos, paralelos y estudiantes. */
export default function ResumenAcademicoView() {
    const { datos, cargando, error, recargar } = useResumenAcademico();

    if (cargando && !datos) return <Esqueleto />;

    if (error || !datos) {
        return (
            <Alerta
                tono="error"
                titulo={error?.titulo ?? 'No se pudo cargar la gestión académica'}
                accion={
                    <button
                        type="button"
                        onClick={() => void recargar()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-card px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                        <RefreshCw className="size-3.5" aria-hidden="true" />
                        Reintentar
                    </button>
                }
            >
                {error?.detalle}
            </Alerta>
        );
    }

    const { materias, periodos, paralelos, estudiantes, paralelosActivos } = datos;

    return (
        <div className="@container min-w-0 space-y-5">
            <Alerta tono="info">
                Solo se muestra información perteneciente a tu cuenta docente.
            </Alerta>

            {/* Acceso directo al asistente de configuración */}
            <Link
                href={ROUTES.docente.configurarPeriodo}
                className="flex flex-col gap-1 rounded-xl border border-border bg-secondary p-4 transition-colors hover:border-ring focus-visible:outline-2 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between"
            >
                <span>
                    <span className="block text-sm font-semibold text-brand">
                        ¿Empieza un nuevo periodo?
                    </span>
                    <span className="block text-xs text-muted-foreground">
                        Crea el periodo, sus materias y los paralelos en 3 pasos, sin cambiar
                        de pantalla.
                    </span>
                </span>
                <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
                    Configurar periodo
                    <ArrowRight className="size-4" aria-hidden="true" />
                </span>
            </Link>

            <div className="grid gap-3 @min-[440px]:grid-cols-2 @min-[880px]:grid-cols-4">
                <TarjetaGestion
                    href={ROUTES.docente.materias}
                    icono={AlignLeft}
                    valor={materias.total}
                    titulo="Mis materias"
                    detalle={pluralizar(materias.activas, 'activa', 'activas')}
                />
                <TarjetaGestion
                    href={ROUTES.docente.periodos}
                    icono={CalendarDays}
                    valor={periodos.total}
                    titulo="Mis periodos"
                    detalle={`${periodos.enCurso} en curso`}
                />
                <TarjetaGestion
                    href={ROUTES.docente.paralelos}
                    icono={LayoutGrid}
                    valor={paralelos.total}
                    titulo="Mis paralelos"
                    detalle="Asignados a ti"
                />
                <TarjetaGestion
                    href={ROUTES.docente.estudiantes}
                    icono={User}
                    valor={estudiantes.total}
                    titulo="Mis estudiantes"
                    detalle={pluralizar(
                        estudiantes.invitacionesPendientes,
                        'invitación pendiente',
                        'invitaciones pendientes',
                    )}
                />
            </div>

            <Card className="p-4 sm:p-5">
                <CardHeader
                    titulo="Mis paralelos activos"
                    descripcion="Paralelos de los periodos que tienes activos"
                    accion={
                        <Link
                            href={ROUTES.docente.paralelos}
                            className="shrink-0 text-xs font-medium text-primary hover:underline"
                        >
                            Ver todos
                        </Link>
                    }
                />

                {paralelosActivos.length === 0 ? (
                    <p className="mt-4 text-sm text-muted-foreground">
                        No tienes paralelos en periodos activos. Crea un periodo y
                        un paralelo desde <strong>Mis periodos</strong> y{' '}
                        <strong>Mis paralelos</strong>.
                    </p>
                ) : (
                    <ul className="mt-4 grid gap-3 @min-[480px]:grid-cols-2 @min-[820px]:grid-cols-3">
                        {paralelosActivos.map((paralelo) => (
                            <li key={paralelo.paraleloId}>
                                <Link
                                    href={`${ROUTES.docente.paralelos}/${paralelo.paraleloId}`}
                                    className="block rounded-lg border border-border p-3 transition-colors hover:border-ring hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
                                >
                                    <p className="text-[11px] font-medium text-primary">
                                        {formatoPeriodo(paralelo.periodo)}
                                    </p>
                                    <p className="mt-0.5 break-words text-sm font-semibold text-foreground">
                                        {paralelo.materia}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {paralelo.nombreParalelo} ·{' '}
                                        {pluralizar(
                                            paralelo.estudiantes,
                                            'estudiante',
                                            'estudiantes',
                                        )}
                                    </p>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>
        </div>
    );
}
