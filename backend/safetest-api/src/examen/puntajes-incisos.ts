/**
 * Puntajes por inciso propios de una evaluación.
 *
 * El banco califica cada inciso contra su `puntaje_max`. Cuando el docente
 * define pesos distintos para los incisos de una pregunta, la nota de la
 * evaluación se calcula con esos pesos sin alterar los puntajes guardados en
 * `respuesta_inciso` (que siguen expresados en puntos del banco).
 *
 * Todas las operaciones conservan exactamente dos decimales para que la suma
 * de los pesos coincida con `examen_pregunta.puntaje` y para que los repartos
 * no arrastren errores de punto flotante.
 */

const CENTIMOS = 100;

export interface IncisoPuntajeBanco {
    letra: string;
    /** Puntaje máximo del inciso en el banco. */
    puntaje_max: number;
}

export interface IncisoPuntajeObtenido {
    letra: string;
    /** Puntaje obtenido en el banco (no en la escala de la evaluación). */
    puntaje_obtenido: number;
}

export type PesosIncisos = Record<string, number>;

/** Redondeo a la precisión con la que se guardan los puntajes. */
export function redondearPuntaje(valor: number): number {
    if (!Number.isFinite(valor)) return 0;

    return Math.round((valor + Number.EPSILON) * CENTIMOS) / CENTIMOS;
}

function aCentimos(valor: number): number {
    return Math.round((valor + Number.EPSILON) * CENTIMOS);
}

/** Acepta números o textos con hasta dos decimales y exige un valor positivo. */
function leerPuntajePositivo(valor: unknown): number | null {
    if (typeof valor !== 'number' && typeof valor !== 'string') return null;

    const texto = String(valor).trim().replace(',', '.');

    if (!/^\d+(?:\.\d{1,2})?$/.test(texto)) return null;

    const numero = Number(texto);

    return Number.isFinite(numero) && numero > 0 ? numero : null;
}

function mismoPuntaje(primero: number, segundo: number): boolean {
    return aCentimos(primero) === aCentimos(segundo);
}

function mapaIncisos(
    incisos: IncisoPuntajeBanco[],
): Map<string, IncisoPuntajeBanco> {
    return new Map(incisos.map((inciso) => [inciso.letra, inciso]));
}

/**
 * Valida y normaliza los pesos de los incisos de una pregunta.
 *
 * Devuelve `null` cuando los pesos no son utilizables (faltan incisos, sobran
 * letras, hay valores inválidos o la suma no coincide con el puntaje de la
 * pregunta). En ese caso el llamador debe caer al reparto proporcional del
 * banco, que es el comportamiento anterior a esta función.
 */
export function normalizarPesosIncisos(
    pesos: unknown,
    incisos: IncisoPuntajeBanco[],
    puntajePregunta: number,
): Map<string, number> | null {
    if (
        typeof pesos !== 'object' ||
        pesos === null ||
        Array.isArray(pesos) ||
        incisos.length === 0 ||
        !Number.isFinite(puntajePregunta) ||
        puntajePregunta <= 0
    ) {
        return null;
    }

    const entradas = Object.entries(pesos as Record<string, unknown>);
    const porLetra = mapaIncisos(incisos);

    if (entradas.length !== porLetra.size) return null;

    for (const inciso of incisos) {
        if (!Object.prototype.hasOwnProperty.call(pesos, inciso.letra)) {
            return null;
        }
    }

    const normalizados = new Map<string, number>();
    let suma = 0;

    for (const [letra, valor] of entradas) {
        if (!porLetra.has(letra)) return null;

        const numero = leerPuntajePositivo(valor);

        if (numero === null) return null;

        normalizados.set(letra, numero);
        suma += numero;
    }

    return mismoPuntaje(suma, puntajePregunta) ? normalizados : null;
}

/**
 * Aporte de una pregunta a la nota de la evaluación.
 *
 * Si los pesos por inciso son válidos, cada inciso aporta
 * `obtenido_banco × (peso_evaluación / puntaje_max_banco)`. Si no lo son, se
 * conserva el reparto proporcional de la pregunta completa, idéntico al
 * comportamiento anterior.
 */
export function calcularAportePregunta(
    incisos: IncisoPuntajeBanco[],
    obtenidos: IncisoPuntajeObtenido[],
    puntajeEvaluacion: number | null | undefined,
    pesos: unknown,
): number {
    if (incisos.length === 0) return 0;

    const maximoBanco = redondearPuntaje(
        incisos.reduce(
            (total, inciso) =>
                total +
                (Number.isFinite(inciso.puntaje_max) && inciso.puntaje_max > 0
                    ? inciso.puntaje_max
                    : 0),
            0,
        ),
    );
    const evaluacion = Number(puntajeEvaluacion);
    const maximoEvaluacion =
        Number.isFinite(evaluacion) && evaluacion > 0
            ? redondearPuntaje(evaluacion)
            : maximoBanco;

    const obtenidoPorLetra = new Map<string, number>();

    for (const item of obtenidos) {
        const valor = Number(item.puntaje_obtenido);

        if (Number.isFinite(valor) && valor >= 0) {
            obtenidoPorLetra.set(item.letra, valor);
        }
    }

    const normalizados = normalizarPesosIncisos(
        pesos,
        incisos,
        maximoEvaluacion,
    );

    if (normalizados) {
        let total = 0;

        for (const inciso of incisos) {
            const maximo = Number(inciso.puntaje_max);

            if (!Number.isFinite(maximo) || maximo <= 0) return 0;

            const obtenido = obtenidoPorLetra.get(inciso.letra) ?? 0;
            const peso = normalizados.get(inciso.letra) ?? 0;

            total += obtenido * (peso / maximo);
        }

        return redondearPuntaje(Math.min(Math.max(total, 0), maximoEvaluacion));
    }

    if (maximoBanco <= 0 || maximoEvaluacion <= 0) return 0;

    let obtenidoTotal = 0;

    for (const inciso of incisos) {
        const maximo = Number(inciso.puntaje_max);

        if (!Number.isFinite(maximo) || maximo <= 0) return 0;

        const obtenido = obtenidoPorLetra.get(inciso.letra) ?? 0;

        obtenidoTotal += Math.min(Math.max(obtenido, 0), maximo);
    }

    return redondearPuntaje(
        (obtenidoTotal * maximoEvaluacion) / maximoBanco,
    );
}

/** Reparte un total en partes iguales con dos decimales y suma exacta. */
export function repartirIgual(total: number, cantidad: number): number[] {
    if (!Number.isInteger(cantidad) || cantidad <= 0) return [];

    const centimos = Math.max(0, aCentimos(total));
    const base = Math.floor(centimos / cantidad);
    const resto = centimos - base * cantidad;

    return Array.from({ length: cantidad }, (_, indice) =>
        (base + (indice < resto ? 1 : 0)) / CENTIMOS,
    );
}

/**
 * Reparte un total de forma proporcional a `partes`, con dos decimales y suma
 * exacta. Los centésimos sobrantes se asignan a las mayores fracciones.
 */
export function repartirProporcional(
    total: number,
    partes: number[],
): number[] {
    if (partes.length === 0) return [];

    const centimos = Math.max(0, aCentimos(total));
    const pesos = partes.map((parte) =>
        Number.isFinite(parte) && parte > 0 ? parte : 0,
    );
    const suma = pesos.reduce((acumulado, peso) => acumulado + peso, 0);

    if (suma <= 0) return repartirIgual(total, partes.length);

    const exactos = pesos.map((peso) => (centimos * peso) / suma);
    const asignados = exactos.map((valor) => Math.floor(valor));
    const resto =
        centimos - asignados.reduce((acumulado, valor) => acumulado + valor, 0);

    const orden = exactos
        .map((valor, indice) => ({ indice, fraccion: valor - Math.floor(valor) }))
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
