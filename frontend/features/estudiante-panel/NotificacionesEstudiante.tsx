'use client';

import { ClipboardList, Mail, TrendingUp } from 'lucide-react';

import CampanaNotificaciones, {
    type EstilosAviso,
} from '@/components/ui/CampanaNotificaciones';
import { useAuth } from '@/features/auth/hooks/useAuth';

import { useNotificacionesEstudiante } from './useNotificacionesEstudiante';

// Ícono y color de cada tipo de aviso del estudiante.
const ESTILOS: EstilosAviso = {
    resultado: {
        Icono: TrendingUp,
        clase: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
    },
    invitacion: {
        Icono: Mail,
        clase: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
    },
    evaluacion: {
        Icono: ClipboardList,
        clase: 'bg-violet-100 text-violet-700 dark:bg-violet-900/50 dark:text-violet-300',
    },
};

/** Campana del estudiante (la lista y su diseño son compartidos con el docente). */
export default function NotificacionesEstudiante() {
    const { usuario } = useAuth();
    const { avisos, leidas, cargando, recargar, marcarLeida, marcarTodas } =
        useNotificacionesEstudiante(usuario?.id);

    return (
        <CampanaNotificaciones
            avisos={avisos}
            leidas={leidas}
            cargando={cargando}
            estilos={ESTILOS}
            onAbrir={() => void recargar()}
            onLeida={marcarLeida}
            onTodas={marcarTodas}
        />
    );
}
