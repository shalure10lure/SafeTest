import {
  COINCIDENCIAS_FOTO,
  ESTADOS_PROCEDIMIENTO_FOTO,
  type AnalisisFotoCorreccion,
  type CoincidenciaFoto,
  type EstadoProcedimientoFoto,
} from '../ia/ai.types';

/** Devuelve el análisis solo si tiene la forma esperada; si no, null. */
export function mapearAnalisisFoto(valor: unknown): AnalisisFotoCorreccion | null {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) {
    return null;
  }
  const { lectura, coincidencia, procedimiento, comentario, resultado_foto } =
    valor as Record<string, unknown>;
  if (
    typeof lectura !== 'string' ||
    typeof comentario !== 'string' ||
    !COINCIDENCIAS_FOTO.includes(coincidencia as CoincidenciaFoto) ||
    !ESTADOS_PROCEDIMIENTO_FOTO.includes(
      procedimiento as EstadoProcedimientoFoto,
    )
  ) {
    return null;
  }
  return {
    lectura,
    coincidencia: coincidencia as CoincidenciaFoto,
    procedimiento: procedimiento as EstadoProcedimientoFoto,
    comentario,
    // Es opcional: los análisis guardados antes de este cambio no lo traen.
    resultado_foto:
      typeof resultado_foto === 'number' && Number.isFinite(resultado_foto)
        ? resultado_foto
        : null,
  };
}



