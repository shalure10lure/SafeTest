'use client';

import Link from 'next/link';
import { BookOpen, CheckCircle2, Mail, TrendingUp, UserRound } from 'lucide-react';

import { Card, CardHeader, StatCard } from '@/components/ui/Card';
import { ROUTES } from '@/constants/routes';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { estudiantePanelService } from '@/features/estudiante-panel/estudiante-panel.service';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';
import { calcularEstado } from '@/features/evaluaciones/estado-evaluacion-estudiante';
import { useEvaluacionesAsignadas } from '@/features/evaluaciones/hooks/useEvaluacionesAsignadas';
import { promedioPublicados } from '@/features/resultados-estudiante/resumen';

// Una fila "etiqueta: valor" de los datos de la cuenta.
function DatoCuenta({ etiqueta, valor }: { etiqueta: string; valor: string }) {
    return (
        <div className="min-w-0 border-l-2 border-emerald-200 pl-3 dark:border-emerald-800">
            <dt className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                {etiqueta}
            </dt>
            <dd className="mt-1 break-words text-sm font-semibold text-foreground">{valor}</dd>
        </div>
    );
}

/** Perfil del estudiante: datos de su cuenta y resumen académico. */
export default function PerfilEstudiantePage() {
    const { usuario } = useAuth();

    // Paralelos en los que está inscrito.
    const { datos: paralelos, cargando: cargandoParalelos } = useCargaPanel(
        () => estudiantePanelService.listarParalelos(),
        'No se pudieron cargar tus paralelos',
    );

    // Evaluaciones y resultados (misma fuente que el Inicio).
    const {
        evaluaciones,
        rendiciones = {},
        resultados = {},
        cargando,
        cargandoEstados = false,
    } = useEvaluacionesAsignadas();

    const cargandoDatos = cargando || cargandoEstados;
    const entregadas = evaluaciones.filter(
        (evaluacion) =>
            calcularEstado(evaluacion, rendiciones[evaluacion.examen_id]).estado ===
            'entregada',
    ).length;
    const promedio = promedioPublicados(Object.values(resultados));

    // Primera letra del nombre para el avatar.
    const inicial = usuario?.nombre.trim().charAt(0).toUpperCase() || '?';

    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1600px] min-h-full space-y-5 p-3 sm:p-6">
            {/* Datos de la cuenta */}
            <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center gap-4">
                    <span
                        aria-hidden="true"
                        className="flex size-16 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300"
                    >
                        {inicial}
                    </span>
                    <div className="min-w-0">
                        <h1 className="break-words text-xl font-semibold text-foreground">
                            {usuario?.nombre ?? 'Estudiante'}
                        </h1>
                        <p className="mt-1 inline-flex items-center gap-1.5 break-all text-sm text-muted-foreground">
                            <Mail className="size-4 shrink-0" aria-hidden="true" />
                            {usuario?.correo ?? '—'}
                        </p>
                    </div>
                </div>

                <dl className="mt-6 grid gap-4 @min-[560px]:grid-cols-3">
                    <DatoCuenta etiqueta="Nombre" valor={usuario?.nombre ?? '—'} />
                    <DatoCuenta etiqueta="Correo institucional" valor={usuario?.correo ?? '—'} />
                    <DatoCuenta etiqueta="Rol" valor="Estudiante" />
                </dl>

                <p className="mt-5 flex items-start gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
                    <UserRound className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    Estos datos vienen de tu cuenta. Si alguno es incorrecto, avisa a tu docente.
                </p>
            </Card>

            {/* Resumen académico */}
            <section
                aria-label="Resumen académico"
                className="grid gap-3 @min-[440px]:grid-cols-2 @min-[800px]:grid-cols-3"
            >
                <StatCard
                    etiqueta="Paralelos inscritos"
                    valor={cargandoParalelos ? '—' : (paralelos?.length ?? 0)}
                    icono={BookOpen}
                    tono="blue"
                />
                <StatCard
                    etiqueta="Evaluaciones completadas"
                    valor={cargandoDatos ? '—' : entregadas}
                    icono={CheckCircle2}
                    tono="emerald"
                />
                <StatCard
                    etiqueta="Promedio general"
                    valor={cargandoDatos || promedio === null ? '—' : `${promedio}/100`}
                    icono={TrendingUp}
                    tono="violet"
                />
            </section>

            {/* Mis paralelos */}
            <Card className="p-5">
                <CardHeader
                    titulo="Mis paralelos"
                    descripcion="Materias y grupos en los que estás inscrito"
                />
                {cargandoParalelos ? (
                    <p role="status" className="mt-3 text-sm text-muted-foreground">
                        Cargando tus paralelos...
                    </p>
                ) : !paralelos || paralelos.length === 0 ? (
                    <p className="mt-3 text-sm text-muted-foreground">
                        Todavía no estás inscrito en ningún paralelo.
                    </p>
                ) : (
                    <ul className="mt-3 flex flex-wrap gap-2">
                        {paralelos.map((paralelo) => (
                            <li key={paralelo.paralelo_id}>
                                <Link
                                    href={ROUTES.estudiante.paraleloDetalle(paralelo.paralelo_id)}
                                    className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted"
                                >
                                    {paralelo.materia ?? 'Materia'} · {paralelo.nombre_paralelo}
                                    {paralelo.periodo && (
                                        <span className="text-xs text-muted-foreground">
                                            {paralelo.periodo}
                                        </span>
                                    )}
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>
        </main>
    );
}
