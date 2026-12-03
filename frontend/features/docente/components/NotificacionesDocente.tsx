'use client';

import { ClipboardCheck, Mail, ShieldAlert } from 'lucide-react';

import CampanaNotificaciones, {
    type EstilosAviso,
} from '@/components/ui/CampanaNotificaciones';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useAvisosLeidos } from '@/lib/useAvisosLeidos';

import { useResumenDocente } from '../hooks/useResumenDocente';

// Ícono y color de cada tipo de aviso del docente.
const ESTILOS: EstilosAviso = {
    correccion: {
        Icono: ClipboardCheck,
        clase: 'bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300',
    },
    seguridad: {
        Icono: ShieldAlert,
        clase: 'bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300',
    },
    invitacion: {
        Icono: Mail,
        clase: 'bg-red-100 text-red-700 dark:bg-red-900/50 dark:text-red-300',
    },
};

/**
 * Campana del docente. Los avisos vienen del resumen del panel (ya filtrados
 * por el docente autenticado) y lo leído se recuerda por usuario.
 */
export default function NotificacionesDocente() {
    const { usuario } = useAuth();
    const { resumen, cargando, recargar } = useResumenDocente();
    const avisos = resumen?.avisos ?? [];

    const { leidas, marcarLeida, marcarTodas } = useAvisosLeidos(
        usuario ? `safetest-notif-docente:${usuario.id}` : null,
    );

    return (
        <CampanaNotificaciones
            avisos={avisos}
            leidas={leidas}
            cargando={cargando && resumen === null}
            estilos={ESTILOS}
            onAbrir={() => void recargar()}
            onLeida={marcarLeida}
            onTodas={() => marcarTodas(avisos.map((aviso) => aviso.id))}
            mensajeVacio="No tienes pendientes por ahora."
        />
    );
}
