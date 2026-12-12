import { all, create } from 'mathjs';

// ─────────────────────────────────────────────────────────────────────────────
// Verificación numérica independiente.
//
// Un modelo de lenguaje predice texto: puede decir que un límite vale 0.5 cuando
// vale -0.125. Por eso el resultado NO se calcula con el modelo: el verificador
// solo TRANSCRIBE la expresión del enunciado y este módulo la calcula con
// aritmética de alta precisión (64 dígitos), donde un error de signo o de
// fracción ya no puede ocurrir.
//
// Soporta: valor de una expresión, límite, derivada en un punto e integral
// definida. Si algo no se puede calcular con seguridad devuelve
// "no_verificable": nunca inventa un resultado.
// ─────────────────────────────────────────────────────────────────────────────

export type TipoComprobacion =
  | 'valor'
  | 'limite'
  | 'limite_infinito'
  | 'derivada'
  | 'integral';

/** Lo que el verificador transcribe del enunciado (sintaxis de mathjs). */
export interface ComprobacionNumerica {
  tipo: TipoComprobacion;
  expresion: string;
  variable?: string;
  punto?: number;
  /** Solo en `limite_infinito`: hacia dónde crece la variable (por defecto, +∞). */
  direccion?: 'mas_infinito' | 'menos_infinito';
  desde?: number;
  hasta?: number;
}

export type ResultadoComprobacion =
  | { estado: 'calculado'; valor: number }
  | { estado: 'no_verificable'; motivo: string };

const MAX_EXPRESION = 400;
const INTERVALOS_SIMPSON = 400;
const RANGO_MAXIMO_INTEGRAL = 1e6;
const PATRON_VARIABLE = /^[A-Za-z][A-Za-z0-9_]{0,9}$/;
const VARIABLES_RESERVADAS = new Set(['e', 'pi', 'i', 'Infinity', 'NaN', 'true', 'false']);

const math = create(all, { number: 'BigNumber', precision: 64 });

// Se guardan las funciones que usamos y se DESACTIVAN dentro de las expresiones:
// el texto viene de un modelo (influenciable por el material), así que no puede
// poder importar funciones, definir unidades ni evaluar más código.
const analizar = math.parse;
const bloqueada = () => {
  throw new Error('Función deshabilitada por seguridad.');
};
math.import(
  {
    import: bloqueada,
    createUnit: bloqueada,
    evaluate: bloqueada,
    parse: bloqueada,
    simplify: bloqueada,
    derivative: bloqueada,
    resolve: bloqueada,
    reviver: bloqueada,
  },
  { override: true },
);

type Compilada = { evaluate(ambito?: Record<string, unknown>): unknown };

/** Convierte un resultado de mathjs en número; falla si es complejo, NaN o infinito. */
function aNumero(valor: unknown): number {
  const numero =
    typeof valor === 'number'
      ? valor
      : valor !== null &&
          typeof valor === 'object' &&
          typeof (valor as { toNumber?: unknown }).toNumber === 'function'
        ? (valor as { toNumber(): number }).toNumber()
        : Number.NaN;

  if (!Number.isFinite(numero)) {
    throw new Error('El resultado no es un número finito.');
  }

  return numero;
}

function compilar(expresion: string): Compilada {
  const texto = expresion.trim();

  if (texto.length === 0 || texto.length > MAX_EXPRESION) {
    throw new Error('Expresión vacía o demasiado larga.');
  }

  return analizar(texto).compile() as Compilada;
}

function leerVariable(variable: string | undefined): string {
  const nombre = (variable ?? 'x').trim();

  if (!PATRON_VARIABLE.test(nombre) || VARIABLES_RESERVADAS.has(nombre)) {
    throw new Error('Nombre de variable no válido.');
  }

  return nombre;
}

function numeroFinito(valor: number | undefined, nombre: string): number {
  if (typeof valor !== 'number' || !Number.isFinite(valor)) {
    throw new Error(`Falta ${nombre} o no es un número.`);
  }

  return valor;
}

const grande = (valor: number | string) => math.bignumber(String(valor));

function evaluarEn(
  funcion: Compilada,
  variable: string,
  x: ReturnType<typeof grande>,
): number {
  return aNumero(funcion.evaluate({ [variable]: x }));
}

function calcularLimite(
  funcion: Compilada,
  variable: string,
  punto: number,
): number {
  const centro = grande(punto);
  const pasos = ['1e-6', '1e-8', '1e-10'];
  const derecha = pasos.map((h) =>
    evaluarEn(funcion, variable, centro.plus(grande(h))),
  );
  const izquierda = pasos.map((h) =>
    evaluarEn(funcion, variable, centro.minus(grande(h))),
  );

  const cerca = (a: number, b: number) =>
    Math.abs(a - b) <= 1e-4 * Math.max(1, Math.abs(a), Math.abs(b));

  // Debe converger por ambos lados y al mismo valor; si no, no hay límite claro.
  if (!cerca(derecha[1], derecha[2]) || !cerca(izquierda[1], izquierda[2])) {
    throw new Error('El límite no converge.');
  }

  if (!cerca(derecha[2], izquierda[2])) {
    throw new Error('Los límites laterales son distintos.');
  }

  return (derecha[2] + izquierda[2]) / 2;
}

/**
 * Límite cuando la variable tiende a ±∞ (también sirve para sucesiones con
 * n → ∞). Se evalúa en valores enormes y se exige que los resultados converjan.
 */
function calcularLimiteInfinito(
  funcion: Compilada,
  variable: string,
  direccion: 'mas_infinito' | 'menos_infinito',
): number {
  const signo = direccion === 'menos_infinito' ? '-' : '';
  const puntos = ['1e10', '1e14', '1e18'].map((p) => grande(`${signo}${p}`));
  const valores = puntos.map((x) => evaluarEn(funcion, variable, x));

  const cerca = (a: number, b: number) =>
    Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

  // Debe estabilizarse: si sigue creciendo o oscila, el límite no es finito.
  if (!cerca(valores[1], valores[2])) {
    throw new Error('El límite no converge a un valor finito.');
  }

  return valores[2];
}

function calcularDerivada(
  funcion: Compilada,
  variable: string,
  punto: number,
): number {
  const centro = grande(punto);
  const h = grande('1e-15');
  // La resta se hace en alta precisión: en doble precisión se perdería todo.
  const adelante = funcion.evaluate({ [variable]: centro.plus(h) }) as ReturnType<typeof grande>;
  const atras = funcion.evaluate({ [variable]: centro.minus(h) }) as ReturnType<typeof grande>;

  return aNumero(adelante.minus(atras).div(h.times(2)));
}

function calcularIntegral(
  funcion: Compilada,
  variable: string,
  desde: number,
  hasta: number,
): number {
  if (!(hasta > desde) || hasta - desde > RANGO_MAXIMO_INTEGRAL) {
    throw new Error('Límites de integración no válidos.');
  }

  const n = INTERVALOS_SIMPSON;
  const paso = grande(hasta).minus(grande(desde)).div(n);
  let suma = evaluarEn(funcion, variable, grande(desde)) + evaluarEn(funcion, variable, grande(hasta));

  for (let i = 1; i < n; i += 1) {
    const x = grande(desde).plus(paso.times(i));
    suma += (i % 2 === 0 ? 2 : 4) * evaluarEn(funcion, variable, x);
  }

  return (suma * aNumero(paso)) / 3;
}

/** Calcula la comprobación; nunca lanza: los fallos se informan como no verificable. */
export function calcularComprobacion(
  comprobacion: ComprobacionNumerica,
): ResultadoComprobacion {
  try {
    const funcion = compilar(comprobacion.expresion);

    switch (comprobacion.tipo) {
      case 'valor':
        return { estado: 'calculado', valor: aNumero(funcion.evaluate({})) };
      case 'limite':
        return {
          estado: 'calculado',
          valor: calcularLimite(
            funcion,
            leerVariable(comprobacion.variable),
            numeroFinito(comprobacion.punto, 'el punto'),
          ),
        };
      case 'limite_infinito':
        return {
          estado: 'calculado',
          valor: calcularLimiteInfinito(
            funcion,
            leerVariable(comprobacion.variable),
            comprobacion.direccion === 'menos_infinito' ? 'menos_infinito' : 'mas_infinito',
          ),
        };
      case 'derivada':
        return {
          estado: 'calculado',
          valor: calcularDerivada(
            funcion,
            leerVariable(comprobacion.variable),
            numeroFinito(comprobacion.punto, 'el punto'),
          ),
        };
      case 'integral':
        return {
          estado: 'calculado',
          valor: calcularIntegral(
            funcion,
            leerVariable(comprobacion.variable),
            numeroFinito(comprobacion.desde, 'el límite inferior'),
            numeroFinito(comprobacion.hasta, 'el límite superior'),
          ),
        };
      default:
        return { estado: 'no_verificable', motivo: 'Tipo de comprobación desconocido.' };
    }
  } catch (error) {
    return {
      estado: 'no_verificable',
      motivo: error instanceof Error ? error.message : 'No se pudo calcular.',
    };
  }
}

/**
 * ¿El valor calculado coincide con el propuesto? Se admite la tolerancia de la
 * pregunta o, como mínimo, un 0,5 % (la IA suele redondear el valor correcto).
 */
export function coincideConValor(
  calculado: number,
  propuesto: number,
  tolerancia = 0,
): boolean {
  const margen = Math.max(tolerancia, Math.abs(propuesto) * 0.005, 1e-9);
  return Math.abs(calculado - propuesto) <= margen;
}

/** Lee una comprobación cruda (JSON del modelo); devuelve null si está mal formada. */
export function leerComprobacion(cruda: unknown): ComprobacionNumerica | null {
  if (typeof cruda !== 'object' || cruda === null || Array.isArray(cruda)) {
    return null;
  }

  const dato = cruda as Record<string, unknown>;
  const tipos: TipoComprobacion[] = [
    'valor',
    'limite',
    'limite_infinito',
    'derivada',
    'integral',
  ];

  if (
    typeof dato.expresion !== 'string' ||
    !tipos.includes(dato.tipo as TipoComprobacion)
  ) {
    return null;
  }

  const numero = (valor: unknown) =>
    typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;

  return {
    tipo: dato.tipo as TipoComprobacion,
    expresion: dato.expresion,
    variable: typeof dato.variable === 'string' ? dato.variable : undefined,
    punto: numero(dato.punto),
    direccion:
      dato.direccion === 'menos_infinito' ? 'menos_infinito' : dato.direccion === 'mas_infinito' ? 'mas_infinito' : undefined,
    desde: numero(dato.desde),
    hasta: numero(dato.hasta),
  };
}
