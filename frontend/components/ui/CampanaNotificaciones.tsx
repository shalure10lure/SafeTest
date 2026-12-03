'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, type LucideIcon } from 'lucide-react';

import { haceTiempo } from '@/lib/tiempo';

/** Un aviso de la campana. */
export interface AvisoCampana {
    id: string;
    tipo: string;
    titulo: string;
    detalle: string;
    fecha: string;
    href: string;
}

/** Ícono y colores de cada tipo de aviso. */
export type EstilosAviso = Record<string, { Icono: LucideIcon; clase: string }>;

interface Props {
    avisos: AvisoCampana[];
    leidas: string[];
    cargando: boolean;
    estilos: EstilosAviso;
    /** Se llama al abrir la lista (sirve para actualizar los datos). */
    onAbrir: () => void;
    onLeida: (id: string) => void;
    onTodas: () => void;
    mensajeVacio?: string;
}

/**
 * Campana de la barra superior con la lista de avisos.
 * La usan el estudiante y el docente: solo cambian los datos y los íconos.
 */
export default function CampanaNotificaciones({
    avisos,
    leidas,
    cargando,
    estilos,
    onAbrir,
    onLeida,
    onTodas,
    mensajeVacio = 'No tienes notificaciones por ahora.',
}: Props) {
    const noLeidas = avisos.filter((aviso) => !leidas.includes(aviso.id)).length;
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
                    if (!abierto) onAbrir();
                    setAbierto((actual) => !actual);
                }}
                aria-label={
                    noLeidas > 0 ? `Notificaciones (${noLeidas} sin leer)` : 'Notificaciones'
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
                                onClick={onTodas}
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
                                {mensajeVacio}
                            </li>
                        ) : (
                            avisos.map((aviso) => {
                                const estilo = estilos[aviso.tipo] ?? Object.values(estilos)[0];
                                const Icono = estilo.Icono;
                                const leida = leidas.includes(aviso.id);

                                return (
                                    <li key={aviso.id}>
                                        <Link
                                            href={aviso.href}
                                            onClick={() => {
                                                onLeida(aviso.id);
                                                setAbierto(false);
                                            }}
                                            className={`flex gap-3 px-4 py-3 hover:bg-muted ${leida ? '' : 'bg-accent/40'}`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${estilo.clase}`}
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
