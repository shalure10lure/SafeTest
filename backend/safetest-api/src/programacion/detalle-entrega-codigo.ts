import { LENGUAJES_CODIGO, validarConfiguracionCodigo } from './configuracion-codigo';
import { validarBorradorCodigo } from './borrador-codigo';
import type { EntregaCodigo } from './entity/entrega-codigo.entity';
import type { VeredictoCodigo } from './correccion-codigo';

const VEREDICTOS = new Set<VeredictoCodigo>(['correcto', 'incorrecto', 'sin_respuesta', 'tiempo_excedido', 'error_ejecucion', 'limite_recursos']);

/** Proyección exclusiva de revisión docente. Nunca serializar la entidad completa. */
export function detalleEntregaCodigo(entrega: EntregaCodigo) {
  let borrador: ReturnType<typeof validarBorradorCodigo> | null = null;
  let configuracion: ReturnType<typeof validarConfiguracionCodigo> | null = null;
  try { if (entrega.borrador !== null) borrador = validarBorradorCodigo(entrega.borrador, LENGUAJES_CODIGO); } catch { /* dato inválido: no exponer */ }
  try { configuracion = validarConfiguracionCodigo(entrega.configuracion); } catch { /* no hay casos fiables */ }
  const resultados = new Map<number, VeredictoCodigo>();
  if (Array.isArray(entrega.resultados)) {
    for (const resultado of entrega.resultados) {
      if (resultado && Number.isInteger(resultado.orden) && VEREDICTOS.has(resultado.estado)) {
        resultados.set(resultado.orden, resultado.estado);
      }
    }
  }
  const casos = (configuracion?.casos ?? []).map((caso, i) => ({
    orden: i + 1,
    es_publico: caso.es_publico,
    peso: caso.peso,
    estado: resultados.get(i + 1) ?? null,
  }));
  return {
    estado: entrega.estado,
    motivo: entrega.motivo,
    lenguaje: borrador?.lenguaje ?? null,
    codigo: borrador?.codigo ?? null,
    entregado_en: entrega.entregado_en,
    calificado_en: entrega.calificado_en,
    porcentaje: entrega.porcentaje,
    casos,
  };
}
