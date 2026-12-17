import {
  validarConfiguracionCodigo,
  type CasoPruebaCodigoConfig,
  type ConfiguracionCodigo,
} from './configuracion-codigo';

/** Contrato mínimo del adaptador. No recibe estados ni salidas del navegador. */
export interface ResultadoMotorCodigo {
  estado_id: number;
  salida: string;
}

export type EstadoCasoCodigo =
  | 'correcto'
  | 'incorrecto'
  | 'tiempo_excedido'
  | 'error_compilacion'
  | 'error_ejecucion'
  | 'pendiente'
  | 'error_motor';

export interface ResultadoCasoEvaluado {
  orden: number;
  estado: EstadoCasoCodigo;
}

/** Solo unifica CRLF y LF, e ignora un único salto de línea al final. */
export function normalizarSalidaCodigo(texto: string): string {
  return texto.replace(/\r\n/g, '\n').replace(/\n$/, '');
}

/** Evalúa un resultado auténtico recuperado por el backend. */
export function evaluarCasoCodigo(
  caso: CasoPruebaCodigoConfig,
  resultado: ResultadoMotorCodigo | null | undefined,
): EstadoCasoCodigo {
  if (!resultado || resultado.estado_id === 1 || resultado.estado_id === 2) {
    return 'pendiente';
  }
  switch (resultado.estado_id) {
    case 3:
      if (typeof resultado.salida !== 'string') return 'error_motor';
      return normalizarSalidaCodigo(resultado.salida) ===
        normalizarSalidaCodigo(caso.salida_esperada) ? 'correcto' : 'incorrecto';
    // El adaptador actual no envía expected_output. Un estado 4 sería inesperado.
    case 5: return 'tiempo_excedido';
    case 6: return 'error_compilacion';
    case 7: case 8: case 9: case 10: case 11: case 12:
      return 'error_ejecucion';
    default: return 'error_motor';
  }
}

/** Cada posición corresponde al orden persistido (1 a N), no a un ID del cliente. */
export function evaluarEntregaCodigo(
  valor: ConfiguracionCodigo,
  resultados: ReadonlyMap<number, ResultadoMotorCodigo>,
): {
  completa: boolean;
  porcentaje: number | null;
  casos: ResultadoCasoEvaluado[];
} {
  const configuracion = validarConfiguracionCodigo(valor);
  const casos = configuracion.casos.map((caso, indice): ResultadoCasoEvaluado => ({
    orden: indice + 1,
    estado: evaluarCasoCodigo(caso, resultados.get(indice + 1)),
  }));
  const completa = casos.every(({ estado }) => estado !== 'pendiente' && estado !== 'error_motor');
  const porcentaje = completa
    ? configuracion.casos.reduce((suma, caso, indice) =>
        suma + (casos[indice].estado === 'correcto' ? caso.peso : 0), 0)
    : null;
  return { completa, porcentaje, casos };
}

/** Proyección explícita: nunca serializar el ejercicio privado directamente. */
export function proyectarConfiguracionCodigoEstudiante(valor: ConfiguracionCodigo) {
  const configuracion = validarConfiguracionCodigo(valor);
  return {
    lenguajes_permitidos: [...configuracion.lenguajes_permitidos],
    codigo_inicial: { ...configuracion.codigo_inicial },
    casos_publicos: configuracion.casos.flatMap((caso, indice) => caso.es_publico
      ? [{ orden: indice + 1, entrada: caso.entrada, salida_esperada: caso.salida_esperada }]
      : []),
  };
}
