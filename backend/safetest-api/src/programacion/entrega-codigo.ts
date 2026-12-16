import { ErrorConfiguracionCodigo, LENGUAJES_CODIGO, validarConfiguracionCodigo, type ConfiguracionCodigo } from './configuracion-codigo';
import { ErrorBorradorCodigo, validarBorradorCodigo, type BorradorCodigo } from './borrador-codigo';

export type MotivoEntregaCodigo = 'configuracion_invalida' | 'borrador_invalido' | 'lenguaje_no_permitido' | 'puntaje_invalido';
export interface DatosEntregaCodigo {
  borrador: BorradorCodigo | null;
  configuracion: ConfiguracionCodigo | null;
  puntaje_max: string | null;
  estado: 'pendiente' | 'requiere_revision';
  motivo: MotivoEntregaCodigo | null;
}

/** Congela únicamente datos validados del servidor. No ejecuta código ni fija notas. */
export function prepararEntregaCodigo(borrador: unknown, configuracion: unknown, maximo: unknown): DatosEntregaCodigo {
  let codigo: BorradorCodigo | null = null;
  let config: ConfiguracionCodigo | null = null;
  let motivo: MotivoEntregaCodigo | null = null;
  if (borrador !== null && borrador !== undefined) {
    try { codigo = validarBorradorCodigo(borrador, LENGUAJES_CODIGO); }
    catch (error) {
      if (!(error instanceof ErrorBorradorCodigo)) throw error;
      motivo = 'borrador_invalido';
    }
  }
  try { config = validarConfiguracionCodigo(configuracion); }
  catch (error) {
    if (!(error instanceof ErrorConfiguracionCodigo)) throw error;
    motivo ??= 'configuracion_invalida';
  }
  if (codigo && config && !config.lenguajes_permitidos.includes(codigo.lenguaje)) {
    motivo ??= 'lenguaje_no_permitido';
  }
  const puntaje = typeof maximo === 'string' || typeof maximo === 'number' ? String(maximo) : '';
  const valido = /^\d+(?:\.\d+)?$/.test(puntaje) && Number.isFinite(Number(puntaje)) && Number(puntaje) > 0;
  if (!valido) motivo ??= 'puntaje_invalido';
  return { borrador: codigo, configuracion: config, puntaje_max: valido ? puntaje : null,
    estado: motivo ? 'requiere_revision' : 'pendiente', motivo };
}
