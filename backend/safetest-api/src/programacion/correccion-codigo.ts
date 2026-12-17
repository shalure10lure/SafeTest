import { validarConfiguracionCodigo, type CasoPruebaCodigoConfig, type ConfiguracionCodigo } from './configuracion-codigo';
import { validarBorradorCodigo, type BorradorCodigo } from './borrador-codigo';
import { normalizarSalidaCodigo } from './evaluador-codigo';
import type { ResultadoConsolaCodigo } from './onlinecompiler.service';

export type VeredictoCodigo = 'correcto' | 'incorrecto' | 'sin_respuesta' | 'tiempo_excedido' | 'error_ejecucion' | 'limite_recursos';
export interface CasoCorregidoCodigo { orden: number; estado: VeredictoCodigo }
export type MotivoWorkerCodigo = 'datos_invalidos' | 'motor_no_disponible' | 'revision_manual' | 'rendicion_no_editable';
const ESTADOS = new Set<VeredictoCodigo>(['correcto', 'incorrecto', 'sin_respuesta', 'tiempo_excedido', 'error_ejecucion', 'limite_recursos']);

/** Nunca almacenar stdout/stderr: pueden contener datos de los casos ocultos. */
export function clasificarResultadoNativo(caso: CasoPruebaCodigoConfig, resultado: ResultadoConsolaCodigo): VeredictoCodigo | null {
  if (resultado.estado === 'success' && resultado.codigo_salida === 0) {
    // El proveedor reemplaza bytes inválidos; no comparar una salida incompleta o ambigua.
    if (resultado.truncado || resultado.salida.includes('\uFFFD')) return null;
    return normalizarSalidaCodigo(resultado.salida) === normalizarSalidaCodigo(caso.salida_esperada) ? 'correcto' : 'incorrecto';
  }
  if (resultado.estado !== 'error') return null;
  switch (resultado.codigo_salida) {
    case 124: return 'tiempo_excedido';
    case 71: case 137: case 153: return 'limite_recursos';
    case 1: case 2: case 139: return 'error_ejecucion';
    // Un estado no documentado no es una calificación fiable.
    default: return null;
  }
}

export function prepararCorreccionCodigo(config: unknown, borrador: unknown, maximo: unknown, resultados: unknown): {
  configuracion: ConfiguracionCodigo; borrador: BorradorCodigo | null; maximo: number; resultados: CasoCorregidoCodigo[];
} {
  const configuracion = validarConfiguracionCodigo(config);
  const codigo = borrador === null ? null : validarBorradorCodigo(borrador, configuracion.lenguajes_permitidos);
  const max = typeof maximo === 'string' || typeof maximo === 'number' ? Number(maximo) : NaN;
  if (!Number.isFinite(max) || max <= 0 || Math.abs(max * 100 - Math.round(max * 100)) > 1e-7) throw new Error('Puntaje inválido.');
  if (!Array.isArray(resultados) || resultados.length > configuracion.casos.length) throw new Error('Resultados inválidos.');
  const casos = resultados.map((r: unknown, i): CasoCorregidoCodigo => {
    if (!r || typeof r !== 'object') throw new Error('Resultado inválido.');
    const { orden, estado } = r as Record<string, unknown>;
    if (orden !== i + 1 || !ESTADOS.has(estado as VeredictoCodigo)) throw new Error('Resultado inválido.');
    return { orden: i + 1, estado: estado as VeredictoCodigo };
  });
  return { configuracion, borrador: codigo, maximo: max, resultados: casos };
}

export function porcentajeCodigo(configuracion: ConfiguracionCodigo, resultados: readonly CasoCorregidoCodigo[]): number | null {
  if (resultados.length !== configuracion.casos.length || resultados.some((r, i) => r.orden !== i + 1 || !ESTADOS.has(r.estado))) return null;
  return configuracion.casos.reduce((suma, caso, i) => suma + (resultados[i].estado === 'correcto' ? caso.peso : 0), 0);
}
