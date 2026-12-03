import type {
  ResultadoCorreccionRespuesta,
  ResultadoGeneracionIa,
  ResultadoSugerenciaTemas,
  SolicitudCorreccionRespuesta,
  SolicitudGeneracionIa,
  SolicitudSugerenciaTemas,
} from '../ai.types';

/**
 * Contrato que debe cumplir cualquier proveedor de IA. Los servicios de
 * generación y corrección dependen de esta interfaz, nunca de un proveedor
 * concreto.
 */
export interface AiProvider {
  generarPreguntas(
    solicitud: SolicitudGeneracionIa,
  ): Promise<ResultadoGeneracionIa>;

  corregirRespuesta(
    solicitud: SolicitudCorreccionRespuesta,
  ): Promise<ResultadoCorreccionRespuesta>;

  /**
   * Sugiere temas de estudio a partir del texto de un material. Es opcional:
   * si un proveedor no lo implementa, la sugerencia no está disponible y el
   * docente puede crear los temas a mano.
   */
  sugerirTemas?(
    solicitud: SolicitudSugerenciaTemas,
  ): Promise<ResultadoSugerenciaTemas>;
}

/** Token de inyección para el proveedor seleccionado por configuración. */
export const AI_PROVIDER = Symbol('AI_PROVIDER');

/** Token independiente para el proveedor de corrección de HU-45. */
export const AI_CORRECCION_PROVIDER = Symbol('AI_CORRECCION_PROVIDER');


