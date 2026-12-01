'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

// Clave donde se recuerda la elección en este navegador (estudiante y docente).
const CLAVE_TEMA = 'safetest-tema-estudiante';

/**
 * Maneja el modo oscuro de los paneles (estudiante y docente).
 * - Recuerda la elección en el navegador (localStorage).
 * - Agrega/quita la clase `dark` en <html> mientras el estudiante está en su panel
 *   y la quita al salir, para no afectar la pantalla de acceso.
 */
export function useTema() {
    // Lee la preferencia guardada (si el navegador no permite leerla, usa claro).
    const [oscuro, setOscuro] = useState<boolean>(() => {
        try {
            return window.localStorage.getItem(CLAVE_TEMA) === 'oscuro';
        } catch {
            return false;
        }
    });

    // Aplica el tema elegido sobre <html>.
    useEffect(() => {
        document.documentElement.classList.toggle('dark', oscuro);

        // Al salir del panel se restaura el tema claro.
        return () => {
            document.documentElement.classList.remove('dark');
        };
    }, [oscuro]);

    // Cambia de tema y lo recuerda.
    const alternar = () => {
        setOscuro((actual) => {
            const siguiente = !actual;
            try {
                window.localStorage.setItem(
                    CLAVE_TEMA,
                    siguiente ? 'oscuro' : 'claro',
                );
            } catch {
                // Sin almacenamiento disponible: el cambio vale solo para esta sesión.
            }
            return siguiente;
        });
    };

    return { oscuro, alternar };
}

/** Botón sol/luna para cambiar entre modo claro y oscuro. */
export default function ToggleTema({
    oscuro,
    onAlternar,
}: {
    oscuro: boolean;
    onAlternar: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onAlternar}
            aria-label={oscuro ? 'Activar modo claro' : 'Activar modo oscuro'}
            aria-pressed={oscuro}
            title={oscuro ? 'Modo claro' : 'Modo oscuro'}
            className="rounded-md p-2 text-muted-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
        >
            {oscuro ? (
                <Sun className="size-5" aria-hidden="true" />
            ) : (
                <Moon className="size-5" aria-hidden="true" />
            )}
        </button>
    );
}

// Nombre anterior (se mantiene para no romper importaciones existentes).
export const useTemaEstudiante = useTema;
