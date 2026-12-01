/** Texto corto tipo «Hace 10 min» para mostrar cuándo ocurrió algo. */
export function haceTiempo(fechaIso: string, ahora: number = Date.now()): string {
    const minutos = Math.floor((ahora - new Date(fechaIso).getTime()) / 60000);

    if (!Number.isFinite(minutos) || minutos < 1) return 'Hace un momento';
    if (minutos < 60) return `Hace ${minutos} min`;

    const horas = Math.floor(minutos / 60);
    if (horas < 24) return `Hace ${horas} h`;

    const dias = Math.floor(horas / 24);
    return dias === 1 ? 'Hace 1 día' : `Hace ${dias} días`;
}
