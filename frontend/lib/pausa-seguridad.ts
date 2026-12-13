/**
 * Pausa breve y acotada del bloqueo por pérdida de foco durante la rendición.
 *
 * Al abrir la cámara, el navegador muestra su aviso de permiso y la ventana
 * pierde el foco unos instantes: eso no es que el estudiante se haya ido del
 * examen. Quien abre la cámara pide una pausa de pocos segundos; el control de
 * seguridad la consulta SOLO para eventos de «pérdida de foco». Cambiar de
 * pestaña o minimizar (la página deja de ser visible) nunca se pausa.
 */

/** Tiempo máximo que puede durar una pausa aunque nadie la libere. */
export const PAUSA_MAXIMA_MS = 20_000;

let pausadaHasta = 0;

/** Pide una pausa de hasta `ms` milisegundos (nunca más de PAUSA_MAXIMA_MS). */
export function pausarSeguridad(ms: number = PAUSA_MAXIMA_MS): void {
    pausadaHasta = Date.now() + Math.min(Math.max(ms, 0), PAUSA_MAXIMA_MS);
}

/**
 * Termina la pausa, dejando un margen corto para los eventos de foco que el
 * navegador dispara justo al cerrar su aviso.
 */
export function liberarSeguridad(graciaMs = 1_500): void {
    pausadaHasta = Date.now() + Math.min(Math.max(graciaMs, 0), PAUSA_MAXIMA_MS);
}

/** ¿Hay una pausa vigente? */
export function seguridadPausada(): boolean {
    return Date.now() < pausadaHasta;
}

/** Solo para pruebas. */
export function reiniciarPausaSeguridad(): void {
    pausadaHasta = 0;
}
