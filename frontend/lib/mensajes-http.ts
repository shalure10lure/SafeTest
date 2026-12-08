/**
 * Mensajes estándar que NestJS/HTTP devuelven en inglés, traducidos al español
 * para que la interfaz use un solo idioma. Solo se traducen los textos
 * genéricos del framework; los mensajes propios del backend ya están en español.
 */
const TRADUCCIONES: Record<string, string> = {
    unauthorized: 'Tu sesión expiró o no está iniciada. Inicia sesión de nuevo.',
    forbidden: 'No tienes permiso para realizar esta acción.',
    'forbidden resource': 'No tienes permiso para realizar esta acción.',
    'not found': 'No encontramos lo que buscas.',
    'bad request': 'La solicitud no es válida. Revisa los datos e inténtalo de nuevo.',
    conflict: 'Esta acción entra en conflicto con el estado actual. Actualiza e inténtalo otra vez.',
    'unprocessable entity': 'Hay datos que no son válidos. Revísalos e inténtalo de nuevo.',
    'internal server error': 'Ocurrió un error en el servidor. Inténtalo de nuevo en unos minutos.',
    'bad gateway': 'El servidor no está respondiendo bien. Inténtalo de nuevo en unos minutos.',
    'service unavailable': 'El servicio no está disponible por ahora. Inténtalo de nuevo en unos minutos.',
    'gateway timeout': 'El servidor tardó demasiado en responder. Inténtalo de nuevo.',
    'too many requests': 'Hiciste muchas solicitudes seguidas. Espera unos segundos e inténtalo de nuevo.',
    'request entity too large': 'El archivo es demasiado grande.',
    'payload too large': 'El archivo es demasiado grande.',
    'network error': 'No pudimos comunicarnos con SafeTest. Revisa tu conexión a internet.',
};

/** Traduce un mensaje genérico en inglés; si no es uno conocido, lo deja igual. */
export function traducirMensajeHttp(texto: string): string {
    const clave = texto.trim().replace(/[.!]+$/, '').toLowerCase();
    return TRADUCCIONES[clave] ?? texto;
}

/**
 * Traduce en el sitio el `message` de un cuerpo de error del backend (texto o
 * lista de textos). Así, cualquier pantalla que lo muestre ya lo recibe en español.
 */
export function traducirCuerpoDeError(cuerpo: unknown): void {
    if (typeof cuerpo !== 'object' || cuerpo === null) return;
    const registro = cuerpo as { message?: unknown };

    if (typeof registro.message === 'string') {
        registro.message = traducirMensajeHttp(registro.message);
    } else if (Array.isArray(registro.message)) {
        registro.message = registro.message.map((m) =>
            typeof m === 'string' ? traducirMensajeHttp(m) : m,
        );
    }
}

/** Las rutas de /auth gestionan su propia sesión: nunca se reintentan solas. */
export function esRutaDeAuth(url: string | undefined): boolean {
    return typeof url === 'string' && url.includes('/auth/');
}
