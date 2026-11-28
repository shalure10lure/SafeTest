import Link from 'next/link';
import { BookOpen, ChevronRight, ClipboardList, FilePlus, GraduationCap, LayoutDashboard, type LucideIcon } from 'lucide-react';

import { Card, CardHeader } from '@/components/ui/Card';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/constants/routes';

interface Acceso {
    label: string;
    icono: LucideIcon;
    href: string;
    /** `false` = la pantalla todavía no existe (se muestra deshabilitado). */
    disponible: boolean;
}

const ACCESOS: Acceso[] = [
    { label: 'Gestión académica', icono: LayoutDashboard, href: ROUTES.docente.resumen, disponible: true },
    { label: 'Crear pregunta', icono: FilePlus, href: ROUTES.docente.preguntaNueva, disponible: true },
    { label: 'Ver banco', icono: BookOpen, href: ROUTES.docente.preguntas, disponible: true },
    { label: 'Crear evaluación', icono: ClipboardList, href: ROUTES.docente.evaluacionNueva, disponible: true },
    { label: 'Pendientes de nota', icono: GraduationCap, href: ROUTES.docente.correccion, disponible: true },
];

const BASE =
    'flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-card-foreground';

export default function AccesoRapido() {
    return (
        <Card className="min-w-0 p-4 sm:p-5">
            <CardHeader titulo="Acceso rápido" />

            <ul className="mt-4 space-y-2">
                {ACCESOS.map((acceso) => (
                    <li key={acceso.label}>
                        {acceso.disponible ? (
                            <Link
                                href={acceso.href}
                                className={cn(
                                    BASE,
                                    'transition-colors hover:bg-secondary hover:border-primary/30 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                                )}
                            >
                                <acceso.icono className="size-4 shrink-0 text-primary" aria-hidden="true" />
                                <span className="min-w-0 flex-1 break-words">{acceso.label}</span>
                                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />                            </Link>
                        ) : (
                            <span
                                aria-disabled="true"
                                title="Próximamente"
                                className={cn(BASE, 'cursor-not-allowed opacity-50')}
                            >
                                <acceso.icono className="size-4 shrink-0 text-primary" aria-hidden="true" />
                                <span className="min-w-0 flex-1 break-words">{acceso.label}</span>
                                <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />                            </span>
                        )}
                    </li>
                ))}
            </ul>
        </Card>
    );
}
