export type CoincidenciaFotoIa =
  | 'coincide'
  | 'parcial'
  | 'no_coincide'
  | 'solo_foto'
  | 'ilegible';

export type ProcedimientoFotoIa =
  | 'correcto'
  | 'incompleto'
  | 'incorrecto'
  | 'no_evaluable';

/** Lo que la IA lee en la foto del procedimiento y cómo lo valora. */
export interface AnalisisFotoIa {
  lectura: string;
  coincidencia: CoincidenciaFotoIa;
  procedimiento: ProcedimientoFotoIa;
  comentario: string;
  /** Número final que la IA leyó en la foto (ejercicios numéricos). */
  resultado_foto?: number | null;
}



