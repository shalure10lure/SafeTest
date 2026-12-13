'use client';

import { useEffect, useState } from 'react';
import { LogIn, ShieldAlert } from 'lucide-react';

import { ROUTES } from '@/constants/routes';
import { EVENTO_SESION_EXPIRADA } from '@/lib/sesion';

/**
 * Aviso claro cuando la sesión terminó y no se pudo renovar sola. Sustituye
 * al «Unauthorized» crudo que antes salía en cada pantalla.
 */
export default function AvisoSesionExpirada() {
    const [abierto, setAbierto] = useState(false);

    useEffect(() => {
        const mostrar = () => setAbierto(true);
        window.addEventListener(EVENTO_SESION_EXPIRADA, mostrar);
        return () => window.removeEventListener(EVENTO_SESION_EXPIRADA, mostrar);
    }, []);

    if (!abierto) return null;

    function iniciarSesion() {
        sessionStorage.removeItem('accessToken');
        window.location.assign(ROUTES.login);
    }

    return (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="sesion-expirada-titulo"
                aria-describedby="sesion-expirada-detalle"
                className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground shadow-xl"
            >
                <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-background text-warning">
                        <ShieldAlert className="size-5" aria-hidden="true" />
                    </span>
                    <div>
                        <h2 id="sesion-expirada-titulo" className="text-lg font-semibold">
                            Tu sesión expiró
                        </h2>
                        <p
                            id="sesion-expirada-detalle"
                            className="mt-1 text-sm text-muted-foreground"
                        >
                            Por seguridad cerramos tu sesión después de un tiempo. Inicia sesión de
                            nuevo para continuar; lo que ya estaba guardado se conserva.
                        </p>
                    </div>
                </div>

                <div className="mt-6 flex justify-end">
                    <button
                        type="button"
                        onClick={iniciarSesion}
                        autoFocus
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"
                    >
                        <LogIn className="size-4" aria-hidden="true" />
                        Iniciar sesión
                    </button>
                </div>
            </div>
        </div>
    );
}
