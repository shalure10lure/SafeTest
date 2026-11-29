'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, ClipboardList, Mail, TrendingUp } from 'lucide-react';

import { useAuth } from '@/features/auth/hooks/useAuth';

import { haceTiempo, type TipoNotificacion } from './notificaciones';
import { useNotificacionesEstudiante } from './useNotificacionesEstudiante';

// Ícono y color de cada tipo de aviso.
const ESTILO_TIPO: Record<TipoNotificacion, { Icono: typeof Bell; clase: string }> = {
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

/** Campana de la barra superior con la lista de avisos del estudiante. */
export default function NotificacionesEstudiante() {
    const { usuario } = useAuth();
    const { avisos, leidas, noLeidas, cargando, recargar, marcarLeida, marcarTodas } =
        useNotificacionesEstudiante(usuario?.id);

    const [abierto, setAbierto] = useState(false);
    const contenedor = useRef<HTMLDivElement>(null);

    // Cierra al hacer clic fuera o con Escape.
    useEffect(() => {
        if (!abierto) return;

        function alHacerClic(evento: MouseEvent) {
            if (!contenedor.current?.contains(evento.target as Node)) setAbierto(false);
        }
        function alTeclear(evento: KeyboardEvent) {
            if (evento.key === 'Escape') setAbierto(false);
        }

        document.addEventListener('mousedown', alHacerClic);
        document.addEventListener('keydown', alTeclear);
        return () => {
            document.removeEventListener('mousedown', alHacerClic);
            document.removeEventListener('keydown', alTeclear);
        };
    }, [abierto]);

    return (
        <div ref={contenedor} className="relative">
            <button
                type="button"
                onClick={() => {
                    // Al abrir se actualiza la lista para ver lo más reciente.
                    if (!abierto) void recargar();
                    setAbierto((actual) => !actual);
                }}
                aria-label={
                    noLeidas > 0
                        ? `Notificaciones (${noLeidas} sin leer)`
                        : 'Notificaciones'
                }
                aria-expanded={abierto}
                aria-haspopup="true"
                className="relative rounded-md p-2 text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
                <Bell className="size-5" aria-hidden="true" />
                {noLeidas > 0 && (
                    <span className="absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-white">
                        {noLeidas > 9 ? '9+' : noLeidas}
                    </span>
                )}
            </button>

            {abierto && (
                <div
                    role="region"
                    aria-label="Notificaciones"
                    className="absolute top-full right-0 z-50 mt-2 w-[min(24rem,calc(100vw-1.5rem))] overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-xl"
                >
                    <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                        <h2 className="text-sm font-semibold">Notificaciones</h2>
                        {noLeidas > 0 && (
                            <button
                                type="button"
                                onClick={marcarTodas}
                                className="text-xs font-medium text-primary hover:underline"
                            >
                                Marcar todo como leído
                            </button>
                        )}
                    </div>

                    <ul className="max-h-[min(26rem,70dvh)] divide-y divide-border overflow-y-auto">
                        {cargando ? (
                            <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                                Cargando...
                            </li>
                        ) : avisos.length === 0 ? (
                            <li className="px-4 py-8 text-center text-sm text-muted-foreground">
                                No tienes notificaciones por ahora.
                            </li>
                        ) : (
                            avisos.map((aviso) => {
                                const { Icono, clase } = ESTILO_TIPO[aviso.tipo];
                                const leida = leidas.includes(aviso.id);

                                return (
                                    <li key={aviso.id}>
                                        <Link
                                            href={aviso.href}
                                            onClick={() => {
                                                marcarLeida(aviso.id);
                                                setAbierto(false);
                                            }}
                                            className={`flex gap-3 px-4 py-3 hover:bg-muted ${leida ? '' : 'bg-accent/40'}`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${clase}`}
                                            >
                                                <Icono className="size-4" />
                                            </span>
                                            <span className="min-w-0 flex-1">
                                                <span
                                                    className={`block break-words text-sm ${leida ? 'text-muted-foreground' : 'font-semibold text-foreground'}`}
                                                >
                                                    {aviso.titulo}
                                                </span>
                                                {aviso.detalle && (
                                                    <span className="mt-0.5 block break-words text-xs text-muted-foreground">
                                                        {aviso.detalle}
                                                    </span>
                                                )}
                                                <span className="mt-1 block text-[11px] text-muted-foreground">
                                                    {haceTiempo(aviso.fecha)}
                                                </span>
                                            </span>
                                            {!leida && (
                                                <span
                                                    aria-label="Sin leer"
                                                    className="mt-1.5 size-2 shrink-0 rounded-full bg-blue-600"
                                                />
                                            )}
                                        </Link>
                                    </li>
                                );
                            })
                        )}
                    </ul>
                </div>
            )}
        </div>
    );
}
