/** 2 -> "2", 2.5 -> "2.5", 0.1 + 0.2 -> "0.3" */
export function formatearPuntos(valor: number): string {
    return String(Number(valor.toFixed(2)));
}

/**
 * Suma puntajes con 2 decimales sin arrastrar el error de punto flotante
 * (0.1 + 0.2 -> 0.3).
 */
export function sumarPuntos(valores: number[]): number {
    const suma = valores.reduce((total, valor) => total + valor, 0);

    return Number(suma.toFixed(2));
}

/** Compara dos puntajes con 2 decimales sin falsos negativos por punto flotante. */
export function puntajesIguales(primero: number, segundo: number): boolean {
    return Number(primero.toFixed(2)) === Number(segundo.toFixed(2));
}

/**
 * Formatea un puntaje uniforme por pregunta. En modo aleatorio el reparto
 * puede no ser divisible a centavos, por eso se conservan hasta 6 decimales.
 */
export function formatearPuntajeUniforme(valor: number): string {
    return String(Number(valor.toFixed(6)));
}

/** Compara puntajes uniformes con la precisión con la que se guardan. */
export function puntajesUniformesIguales(
    primero: number,
    segundo: number,
): boolean {
    return Number(primero.toFixed(6)) === Number(segundo.toFixed(6));
}

/**
 * Texto de un puntaje uniforme -> número, o `null` si no cumple el contrato:
 * número positivo con un máximo de 6 decimales. Acepta coma o punto.
 */
export function parsearPuntajeUniforme(valor: string): number | null {
    const texto = valor.trim().replace(',', '.');

    if (!/^\d+(?:\.\d{1,6})?$/.test(texto)) return null;

    const numero = Number(texto);

    return Number.isFinite(numero) && numero > 0 ? numero : null;
}

const CENTIMOS = 100;

/**
 * Reparte un total en partes iguales con 2 decimales y suma exacta. Los
 * centésimos sobrantes se asignan a las primeras partes.
 */
export function repartirIgual(total: number, cantidad: number): number[] {
    if (!Number.isInteger(cantidad) || cantidad <= 0) return [];

    const centimos = Math.max(
        0,
        Math.round((total + Number.EPSILON) * CENTIMOS),
    );
    const base = Math.floor(centimos / cantidad);
    const resto = centimos - base * cantidad;

    return Array.from(
        { length: cantidad },
        (_, indice) => (base + (indice < resto ? 1 : 0)) / CENTIMOS,
    );
}

/**
 * Reparte un total de forma proporcional a `partes`, con 2 decimales y suma
 * exacta. Los centésimos sobrantes se asignan a las mayores fracciones. Si
 * todas las partes son cero, reparte en partes iguales.
 */
export function repartirProporcional(
    total: number,
    partes: number[],
): number[] {
    if (partes.length === 0) return [];

    const centimos = Math.max(
        0,
        Math.round((total + Number.EPSILON) * CENTIMOS),
    );
    const pesos = partes.map((parte) =>
        Number.isFinite(parte) && parte > 0 ? parte : 0,
    );
    const suma = pesos.reduce((acumulado, peso) => acumulado + peso, 0);

    if (suma <= 0) return repartirIgual(total, partes.length);

    const exactos = pesos.map((peso) => (centimos * peso) / suma);
    const asignados = exactos.map((valor) => Math.floor(valor));
    const resto =
        centimos -
        asignados.reduce((acumulado, valor) => acumulado + valor, 0);

    const orden = exactos
        .map((valor, indice) => ({
            indice,
            fraccion: valor - Math.floor(valor),
        }))
        .sort(
            (primero, segundo) =>
                segundo.fraccion - primero.fraccion ||
                primero.indice - segundo.indice,
        );

    for (let sobrante = 0; sobrante < resto; sobrante += 1) {
        asignados[orden[sobrante % orden.length].indice] += 1;
    }

    return asignados.map((valor) => valor / CENTIMOS);
}

/**
 * Texto de un campo de puntaje -> número, o `null` si no cumple el contrato:
 * número positivo con un máximo de 2 decimales. Acepta coma o punto.
 */
export function parsearPuntaje(valor: string): number | null {
    const texto = valor.trim().replace(',', '.');

    if (!/^\d+(?:\.\d{1,2})?$/.test(texto)) return null;

    const numero = Number(texto);

    return Number.isFinite(numero) && numero > 0 ? numero : null;
}