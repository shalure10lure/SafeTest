import { LENGUAJES_CODIGO, validarConfiguracionCodigo } from './configuracion-codigo';
import { validarBorradorCodigo } from './borrador-codigo';
import type { EntregaCodigo } from './entity/entrega-codigo.entity';
import type { VeredictoCodigo } from './correccion-codigo';

const VEREDICTOS = new Set<VeredictoCodigo>([
  'correcto', 'incorrecto', 'sin_respuesta', 'tiempo_excedido', 'error_ejecucion', 'limite_recursos',
]);

/** Solo usar después de autorizar el resultado oficial de la rendición. */
export function resultadoCodigoEstudiante(entrega: EntregaCodigo, solucionesPublicadas: boolean) {
  let borrador: ReturnType<typeof validarBorradorCodigo> | null = null;
  try {
    borrador = validarBorradorCodigo(entrega.borrador, LENGUAJES_CODIGO);
  } catch { /* Entrega sin código o inválida. No exponer contenido no validado. */ }

  const porcentaje = entrega.estado === 'calificada' &&
    typeof entrega.porcentaje === 'number' && Number.isInteger(entrega.porcentaje) &&
    entrega.porcentaje >= 0 && entrega.porcentaje <= 100 ? entrega.porcentaje : null;

  // Los resultados por caso son información adicional a la nota oficial.
  // Solo se revelan los casos públicos y cuando el docente publica las soluciones.
  // Nunca enviar entradas, salidas, pesos, casos ocultos ni motivos internos.
  const casosPublicos: { orden: number; estado: VeredictoCodigo }[] = [];
  if (solucionesPublicadas && porcentaje !== null) {
    try {
      const config = validarConfiguracionCodigo(entrega.configuracion);
      const resultados = entrega.resultados;
      if (Array.isArray(resultados) && resultados.length === config.casos.length &&
          resultados.every((r, i) => r && r.orden === i + 1 && VEREDICTOS.has(r.estado))) {
        config.casos.forEach((caso, i) => {
          if (caso.es_publico) casosPublicos.push({ orden: i + 1, estado: resultados[i].estado });
        });
      }
    } catch { /* No mostrar veredictos si la instantánea no es fiable. */ }
  }

  return {
    lenguaje: borrador?.lenguaje ?? null,
    codigo: borrador?.codigo ?? null,
    porcentaje_motor: porcentaje,
    casos_publicos: casosPublicos,
  };
}
