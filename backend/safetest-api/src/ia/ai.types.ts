import type { TipoRespuesta } from '../pregunta/entity/dtos/create-pregunta.dto';

/** Dificultad manejada por el banco de preguntas. */
export type DificultadIa = 'facil' | 'media' | 'dificil';

export interface MaterialIa {
  titulo: string;
  texto: string;
}

/** Entrada del proveedor de IA. No incluye ids ni datos del docente. */
export interface SolicitudGeneracionIa {
  materia: string;
  tema: string;
  tipo_respuesta: TipoRespuesta;
  cantidad: number;
  dificultad: DificultadIa;
  materiales: MaterialIa[];
}

/** Entrada para sugerir temas a partir de un material. Sin ids ni datos del docente. */
export interface SolicitudSugerenciaTemas {
  materia: string;
  titulo: string;
  /** Texto extraído del material (el servidor ya verificó la autorización). */
  texto: string;
  /** Temas que la materia ya tiene, para no repetirlos. */
  temas_existentes: string[];
  /** Máximo de temas que se piden. */
  max_temas: number;
}

export interface ResultadoSugerenciaTemas {
  /** Nombres de tema ya limpios y sin repetidos. */
  temas: string[];
  proveedor: string;
  modelo: string | null;
  tokens: TokensIa;
}

import type { RecursoIa } from './recursos-ia';

/** Cómo se comprobó que la respuesta de una pregunta generada es correcta. */
export type MetodoVerificacionIa = 'calculo' | 'segunda_revision' | 'ninguno';

export interface VerificacionIa {
  /** `verificada`: una comprobación independiente coincide con la respuesta. */
  estado: 'verificada' | 'sin_verificar';
  metodo: MetodoVerificacionIa;
  /** Frase corta para el docente (por ejemplo, "El cálculo independiente da 0.5"). */
  detalle?: string;
  /** La cita de apoyo del modelo se encontró en los materiales. */
  evidencia_en_material?: boolean;
}

export interface OpcionIa {
  texto_opcion: string;
  es_correcta: boolean;
}

/**
 * Propuesta cruda del proveedor. El servidor completa el puntaje y valida la
 * estructura antes de persistirla.
 *
 * `dificultad` es autoritativa de la solicitud: el proveedor puede declararla,
 * pero si lo hace debe coincidir con el nivel pedido. Nunca se acepta una
 * dificultad distinta solo porque el modelo la escriba en su respuesta.
 */
export interface PreguntaIa {
  enunciado: string;
  tipo_respuesta: TipoRespuesta;
  dificultad?: DificultadIa;
  opciones?: OpcionIa[];
  valor_correcto?: number;
  tolerancia?: number;
  solucion_referencia?: string;
  explicacion?: string;
  /** Fórmulas (LaTeX) y tablas que acompañan al enunciado. */
  recursos?: RecursoIa[];
  /** La IA sugiere pedir foto del procedimiento (ejercicios de cálculo). */
  requiere_procedimiento?: boolean;
  /** Cita textual del material que respalda la respuesta (solo para verificar). */
  evidencia?: string;
  /** Resultado de la verificación automática (lo completa el proveedor). */
  verificacion?: VerificacionIa;
}

export interface TokensIa {
  entrada: number | null;
  salida: number | null;
  total: number | null;
}

export interface ResultadoGeneracionIa {
  preguntas: PreguntaIa[];
  proveedor: string;
  modelo: string | null;
  tokens: TokensIa;
}

/**
 * Criterio disponible para corregir una respuesta. Solo contiene información
 * académica: nunca ids, datos del docente ni del estudiante.
 */
export interface CriterioCorreccionIa {
  valor_correcto?: number;
  tolerancia?: number;
  rubrica?: string;
  solucion_referencia?: string;
}

/** Foto del procedimiento del estudiante que se envía al modelo. */
export interface ImagenCorreccion {
  mime: 'image/png' | 'image/jpeg' | 'image/webp';
  /** Contenido en base64 (sin prefijo data:). */
  base64: string;
}

/** Entrada del proveedor para corregir una respuesta abierta o cerrada. */
export interface SolicitudCorreccionRespuesta {
  enunciado: string;
  tipo_respuesta: TipoRespuesta;
  respuesta_estudiante: string;
  criterio: CriterioCorreccionIa;
  puntaje_max: number;
  /** Fotos del procedimiento (hasta 3). Son datos no confiables. */
  imagenes?: ImagenCorreccion[];
}

export interface ErrorCorreccionRespuesta {
  tipo: string;
  descripcion: string;
  ubicacion?: string;
}

/**
 * Resultado crudo del proveedor. El worker lo normaliza (puntaje recortado y
 * redondeado) y lo valida antes de persistirlo.
 */
/** Cómo se compara la respuesta escrita con lo que aparece en la foto. */
export type CoincidenciaFoto =
  | 'coincide'
  | 'parcial'
  | 'no_coincide'
  | 'solo_foto'
  | 'ilegible';

export type EstadoProcedimientoFoto =
  | 'correcto'
  | 'incompleto'
  | 'incorrecto'
  | 'no_evaluable';

/** Lo que la IA ve en la foto del procedimiento y cómo lo valora. */
export interface AnalisisFotoCorreccion {
  /** Resumen de lo que se lee en la foto: pasos y resultado final. */
  lectura: string;
  coincidencia: CoincidenciaFoto;
  procedimiento: EstadoProcedimientoFoto;
  comentario: string;
  /**
   * Número final que la IA lee en la foto (solo en ejercicios numéricos).
   * El sistema lo compara por su cuenta con la respuesta escrita y con el valor
   * correcto: la IA solo lee, no decide si dos números coinciden.
   */
  resultado_foto?: number | null;
}

export const COINCIDENCIAS_FOTO: readonly CoincidenciaFoto[] = [
  'coincide',
  'parcial',
  'no_coincide',
  'solo_foto',
  'ilegible',
];
export const ESTADOS_PROCEDIMIENTO_FOTO: readonly EstadoProcedimientoFoto[] = [
  'correcto',
  'incompleto',
  'incorrecto',
  'no_evaluable',
];

export interface ResultadoCorreccionRespuesta {
  puntaje_sugerido: number;
  valoracion: string;
  explicacion: string;
  errores: ErrorCorreccionRespuesta[];
  confianza: number | null;
  /** Solo cuando hubo fotos adjuntas. */
  analisis_foto?: AnalisisFotoCorreccion | null;
  proveedor: string;
  modelo: string | null;
}







