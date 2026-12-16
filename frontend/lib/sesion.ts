/** Evento que avisa a la interfaz que la sesión ya no se pudo renovar. */
export const EVENTO_SESION_EXPIRADA = 'safetest:sesion-expirada';

let ultimoAviso = 0;

/** Avisa una sola vez por tanda de errores (varias solicitudes fallan a la vez). */
export function avisarSesionExpirada(): void {
    if (typeof window === 'undefined') return;

    const ahora = Date.now();
    if (ahora - ultimoAviso < 5_000) return;

    ultimoAviso = ahora;
    window.dispatchEvent(new Event(EVENTO_SESION_EXPIRADA));
}

/** Solo para pruebas. */
export function reiniciarAvisoSesion(): void {
    ultimoAviso = 0;
}
