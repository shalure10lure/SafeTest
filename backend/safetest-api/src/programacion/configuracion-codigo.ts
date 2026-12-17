/** Identificadores internos estables, independientes de la API de ejecución. */
export const LENGUAJES_CODIGO = ['python3', 'cpp'] as const;
export type LenguajeCodigo = (typeof LENGUAJES_CODIGO)[number];

export interface CasoPruebaCodigoConfig {
  entrada: string;
  salida_esperada: string;
  peso: number;
  es_publico: boolean;
}

export interface ConfiguracionCodigo {
  lenguajes_permitidos: LenguajeCodigo[];
  codigo_inicial: Partial<Record<LenguajeCodigo, string>>;
  casos: CasoPruebaCodigoConfig[];
}

export class ErrorConfiguracionCodigo extends Error {}

function exigir(condicion: unknown, mensaje: string): asserts condicion {
  if (!condicion) throw new ErrorConfiguracionCodigo(mensaje);
}

function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function lenguajeValido(valor: unknown): valor is LenguajeCodigo {
  return LENGUAJES_CODIGO.some((lenguaje) => lenguaje === valor);
}

function textoValido(valor: unknown, maxBytes: number): valor is string {
  return typeof valor === 'string' && !valor.includes('\0') &&
    Buffer.byteLength(valor, 'utf8') <= maxBytes;
}

/**
 * Valida datos de configuración, incluso si no pasaron por ValidationPipe.
 * No recorta entradas, salidas ni código: los espacios pueden ser significativos.
 * No invoca el compilador ni recibe credenciales o límites de ejecución del cliente.
 */
export function validarConfiguracionCodigo(valor: unknown): ConfiguracionCodigo {
  exigir(objeto(valor), 'La configuración de programación es obligatoria.');
  const lenguajes = valor.lenguajes_permitidos;
  exigir(Array.isArray(lenguajes) && lenguajes.length > 0 && lenguajes.every(lenguajeValido),
    'Selecciona al menos un lenguaje habilitado (python3 o cpp).');
  exigir(new Set(lenguajes).size === lenguajes.length, 'Los lenguajes no pueden repetirse.');

  const inicial = valor.codigo_inicial === undefined ? {} : valor.codigo_inicial;
  exigir(objeto(inicial), 'El código inicial debe ser un objeto por lenguaje.');
  const codigoInicial: ConfiguracionCodigo['codigo_inicial'] = {};
  for (const [lenguaje, codigo] of Object.entries(inicial)) {
    exigir(lenguajeValido(lenguaje) && lenguajes.includes(lenguaje),
      'El código inicial corresponde a un lenguaje no permitido.');
    exigir(textoValido(codigo, 50_000), 'El código inicial supera 50000 bytes o contiene NUL.');
    codigoInicial[lenguaje] = codigo;
  }

  const casos = valor.casos;
  exigir(Array.isArray(casos) && casos.length >= 2 && casos.length <= 10,
    'Configura entre 2 y 10 casos de prueba.');
  const entradas = new Set<string>();
  const normalizados = casos.map((caso: unknown, indice: number): CasoPruebaCodigoConfig => {
    const prefijo = `Caso ${indice + 1}: `;
    exigir(objeto(caso), prefijo + 'configuración inválida.');
    exigir(textoValido(caso.entrada, 10_000), prefijo + 'entrada inválida (máximo 10000 bytes).');
    exigir(textoValido(caso.salida_esperada, 10_000), prefijo + 'salida inválida (máximo 10000 bytes).');
    exigir(typeof caso.peso === 'number' && Number.isInteger(caso.peso) && caso.peso >= 1 && caso.peso <= 100,
      prefijo + 'el peso debe ser un entero entre 1 y 100.');
    exigir(typeof caso.es_publico === 'boolean', prefijo + 'indica si es público u oculto.');
    exigir(!entradas.has(caso.entrada), prefijo + 'la entrada ya está configurada en otro caso.');
    entradas.add(caso.entrada);
    return {
      entrada: caso.entrada,
      salida_esperada: caso.salida_esperada,
      peso: caso.peso,
      es_publico: caso.es_publico,
    };
  });
  exigir(normalizados.some((caso) => caso.es_publico) && normalizados.some((caso) => !caso.es_publico),
    'Agrega al menos un caso público y uno oculto.');
  exigir(normalizados.reduce((suma, caso) => suma + caso.peso, 0) === 100,
    'Los pesos de los casos deben sumar exactamente 100.');
  return { lenguajes_permitidos: [...lenguajes], codigo_inicial: codigoInicial, casos: normalizados };
}
