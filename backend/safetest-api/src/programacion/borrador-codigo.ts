import type { LenguajeCodigo } from './configuracion-codigo';

export interface BorradorCodigo {
  lenguaje: LenguajeCodigo;
  codigo: string;
}

export class ErrorBorradorCodigo extends Error {}

/** Admite código vacío: borrar el editor también debe persistirse. */
export function validarBorradorCodigo(
  valor: unknown,
  permitidos: readonly LenguajeCodigo[],
): BorradorCodigo {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    throw new ErrorBorradorCodigo('El borrador de código no es válido.');
  }
  const { lenguaje, codigo } = valor as Record<string, unknown>;
  if ((lenguaje !== 'python3' && lenguaje !== 'cpp') || !permitidos.includes(lenguaje)) {
    throw new ErrorBorradorCodigo('El lenguaje no está permitido en este ejercicio.');
  }
  if (typeof codigo !== 'string' || codigo.includes('\0') || Buffer.byteLength(codigo, 'utf8') > 50_000) {
    throw new ErrorBorradorCodigo('El código debe contener hasta 50000 bytes y no contener NUL.');
  }
  // Nunca conservar propiedades adicionales enviadas por el cliente.
  return { lenguaje, codigo };
}
