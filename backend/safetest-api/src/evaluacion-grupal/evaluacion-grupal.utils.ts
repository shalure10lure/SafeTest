/**
 * Reglas puras de las evaluaciones grupales. No tocan la base ni Nest, por lo
 * que se prueban sin infraestructura.
 */

export interface VentanaEvaluacion {
  estado: string;
  disponible_desde: Date | null;
  disponible_hasta: Date | null;
}

export type EstadoVentana = 'borrador' | 'proxima' | 'abierta' | 'cerrada';

export function estadoVentana(
  evaluacion: VentanaEvaluacion,
  ahora: Date = new Date(),
): EstadoVentana {
  if (evaluacion.estado !== 'publicada') return 'borrador';
  if (evaluacion.disponible_desde && ahora < evaluacion.disponible_desde) return 'proxima';
  if (evaluacion.disponible_hasta && ahora > evaluacion.disponible_hasta) return 'cerrada';
  return 'abierta';
}

const redondear2 = (valor: number): number => Math.round(valor * 100) / 100;

/** Convierte un numeric de Postgres (string) en número, o null. */
export function aNumero(valor: string | number | null | undefined): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

/**
 * Nota final = grupal × peso + individual × (1 − peso).
 * Si falta alguna de las dos notas, la final queda pendiente (null): nunca se
 * asume 0 para no perjudicar a un estudiante por un dato que aún no existe.
 */
export function calcularNotaFinal(
  notaGrupal: number | null,
  notaIndividual: number | null,
  ponderacionGrupal: number,
): number | null {
  if (notaGrupal === null || notaIndividual === null) return null;
  const peso = Math.min(100, Math.max(0, ponderacionGrupal)) / 100;
  return redondear2(notaGrupal * peso + notaIndividual * (1 - peso));
}

/** Promedio simple redondeado a 2 decimales; null si no hay valores. */
export function promedio(valores: number[]): number | null {
  if (valores.length === 0) return null;
  return redondear2(valores.reduce((suma, valor) => suma + valor, 0) / valores.length);
}

/** Mezcla Fisher-Yates con generador inyectable (determinista en pruebas). */
export function mezclar<T>(lista: readonly T[], azar: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * Reparte `total` estudiantes en equipos de como mucho `maximo`, lo más
 * parejos posible (nunca queda un equipo de 1 si se puede evitar).
 * Ej.: 10 estudiantes con máximo 3 -> [3, 3, 2, 2].
 */
export function tamanosDeEquipos(total: number, maximo: number): number[] {
  if (total <= 0 || maximo <= 0) return [];
  const cantidad = Math.ceil(total / maximo);
  const base = Math.floor(total / cantidad);
  const resto = total % cantidad;
  return Array.from({ length: cantidad }, (_, i) => (i < resto ? base + 1 : base));
}

/** Recorta al máximo la cantidad de caracteres que entiende la IA. */
export function recortarTexto(texto: string, maximo: number): { texto: string; recortado: boolean } {
  if (texto.length <= maximo) return { texto, recortado: false };
  return { texto: texto.slice(0, maximo), recortado: true };
}

/** Nombre sugerido para los equipos creados automáticamente. */
export function nombreEquipo(numero: number): string {
  return `Equipo ${String(numero).padStart(2, '0')}`;
}

/** Primer número libre para «Equipo NN», dado lo que ya existe. */
export function siguienteNumeroEquipo(nombresExistentes: readonly string[]): number {
  const usados = new Set(nombresExistentes);
  let numero = 1;
  while (usados.has(nombreEquipo(numero))) numero += 1;
  return numero;
}
