import { Megaphone } from 'lucide-react';

import { Badge, Card } from '@/components/ui/Card';

import { fechaHora } from '../formato';
import type { AvisoDocente } from '../types';

const TRES_DIAS_MS = 3 * 24 * 60 * 60 * 1000;

/** Cambios que el docente hizo después de publicar, para que nadie trabaje con información vieja. */
export default function AvisosDocente({ avisos, ahora }: { avisos: AvisoDocente[]; ahora: number }) {
    if (avisos.length === 0) return null;

    return (
        <Card className="space-y-3 border-amber-300 p-5 dark:border-amber-800">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Megaphone className="size-4 text-amber-600" aria-hidden="true" /> Avisos de tu docente
            </h2>
            <p className="text-xs text-muted-foreground">Tu docente cambió algo de esta actividad. Léelo antes de seguir trabajando.</p>
            <ul className="space-y-2">
                {avisos.map((aviso) => (
                    <li key={aviso.id} className="rounded-md bg-muted/50 p-3 text-sm">
                        <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                            {fechaHora(aviso.fecha)}
                            {ahora - new Date(aviso.fecha).getTime() < TRES_DIAS_MS && <Badge tono="amber">Reciente</Badge>}
                        </p>
                        <p className="mt-1">{aviso.mensaje}</p>
                    </li>
                ))}
            </ul>
        </Card>
    );
}
