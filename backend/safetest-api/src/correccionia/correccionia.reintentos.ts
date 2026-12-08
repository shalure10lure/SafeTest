import { ErrorGeneracionIa } from '../ia/ia.errors';

/** Estados HTTP del proveedor que suelen resolverse solos en segundos. */
const ESTADOS_TRANSITORIOS = new Set([429, 500, 502, 503, 504]);

/** Esperas entre intentos: hasta 3 intentos en total. */
export const RETRASOS_REINTENTO_MS = [2_000, 5_000];

/**
 * ¿Es un fallo pasajero del proveedor (saturación, límite momentáneo)?
 * Los timeouts NO se reintentan: ya consumieron todo el tiempo disponible.
 */
export function esFalloTransitorio(error: unknown): boolean {
  return (
    error instanceof ErrorGeneracionIa &&
    error.reintentable &&
    error.estadoHttp !== null &&
    ESTADOS_TRANSITORIOS.has(error.estadoHttp)
  );
}

interface OpcionesReintento {
  retrasosMs?: number[];
  esperar?: (ms: number) => Promise<void>;
}

const esperarReal = (ms: number) =>
  new Promise<void>((resolver) => setTimeout(resolver, ms));

/**
 * Ejecuta `operacion` y, si falla por saturación del proveedor, reintenta con
 * una espera creciente. Cualquier otro error se propaga de inmediato.
 */
export async function conReintentosTransitorios<T>(
  operacion: () => Promise<T>,
  opciones: OpcionesReintento = {},
): Promise<T> {
  const retrasos = opciones.retrasosMs ?? RETRASOS_REINTENTO_MS;
  const esperar = opciones.esperar ?? esperarReal;

  for (let intento = 0; ; intento += 1) {
    try {
      return await operacion();
    } catch (error) {
      if (intento >= retrasos.length || !esFalloTransitorio(error)) {
        throw error;
      }
      await esperar(retrasos[intento]);
    }
  }
}
