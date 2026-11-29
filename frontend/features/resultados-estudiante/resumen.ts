import type { ResultadoListadoEstudiante } from './resultados.types';

/** Porcentaje mínimo (sobre 100) para considerar una evaluación aprobada. */
export const NOTA_MINIMA_APROBACION = 51;

/** Porcentaje (0-100) a partir de una nota y su total; null si no se puede calcular. */
export function porcentajeDeNota(
    nota: string | number | null,
    total: string | number | null,
): number | null {
    const valorNota = Number(nota);
    const valorTotal = Number(total);

    // Evita NaN, divisiones entre cero y totales inválidos.
    if (nota === null || total === null) return null;
    if (!Number.isFinite(valorNota) || !Number.isFinite(valorTotal) || valorTotal <= 0) {
        return null;
    }

    return Math.min(100, Math.max(0, (valorNota / valorTotal) * 100));
}

/** Porcentaje (0-100) de un resultado publicado; null si no se puede calcular. */
export function porcentajeResultado(
    resultado: ResultadoListadoEstudiante,
): number | null {
    // Solo hay nota cuando el docente publicó el resultado.
    if (resultado.estado !== 'publicado') return null;

    const nota = Number(resultado.nota_final);
    const total = Number(resultado.puntaje_total);

    // Evita NaN, divisiones entre cero y totales inválidos.
    if (!Number.isFinite(nota) || !Number.isFinite(total) || total <= 0) {
        return null;
    }

    return Math.min(100, Math.max(0, (nota / total) * 100));
}

/** Promedio general (sobre 100) de los resultados publicados; null si no hay. */
export function promedioPublicados(
    resultados: ResultadoListadoEstudiante[],
): number | null {
    const porcentajes = resultados
        .map(porcentajeResultado)
        .filter((valor): valor is number => valor !== null);

    if (porcentajes.length === 0) return null;

    const suma = porcentajes.reduce((acumulado, valor) => acumulado + valor, 0);
    return Math.round(suma / porcentajes.length);
}

/** Color del texto de la nota según el porcentaje (verde, ámbar, rojo). */
export function claseColorNota(porcentaje: number | null): string {
    if (porcentaje === null) return 'text-muted-foreground';
    if (porcentaje >= 80) return 'text-emerald-600';
    if (porcentaje >= 60) return 'text-amber-600';
    return 'text-red-600';
}

/** Formatea un número a texto local (es-BO) con hasta 2 decimales. */
export function formatoNumero(valor: string | number | null): string {
    if (valor === null) return '—';
    const numero = Number(valor);
    return Number.isFinite(numero)
        ? numero.toLocaleString('es-BO', { maximumFractionDigits: 2 })
        : '—';
}
