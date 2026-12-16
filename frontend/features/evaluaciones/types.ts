import type { DificultadPregunta } from '@/features/preguntas/types';

/** El backend solo guarda estos dos. "Completada" y "Pendiente" se derivarán después. */
export type EstadoExamen = 'borrador' | 'publicado';

export type ModoSeleccion = 'manual' | 'aleatorio';

export type OrdenPreguntas = 'definido' | 'aleatorio';

/** `al_publicar` = tras revisión docente; `inmediata` = automática cuando corresponda. */
export type ModoEntregaNota = 'al_publicar' | 'inmediata';

/** `paralelos` = paralelos completos; `estudiantes` = estudiantes específicos. */
export type ModoAsignacion = 'paralelos' | 'estudiantes';

export type EstadoDisponibilidadEvaluacion =
    | 'proxima'
    | 'disponible'
    | 'finalizada';

/**
 * Metadatos de una evaluación asignada al estudiante autenticado.
 * Las fechas Date del DTO backend se reciben como strings ISO por JSON.
 */
export interface EvaluacionAsignada {
    examen_id: number;
    titulo: string | null;
    materia: string | null;
    docente: string | null;
    disponible_desde: string | null;
    disponible_hasta: string | null;
    duracion_min: number | null;
    total_preguntas: number;
    estado_disponibilidad: EstadoDisponibilidadEvaluacion | null;
}

/** Metadatos de acceso previo, sin preguntas ni datos de rendición. */
export interface InstruccionesEvaluacionEstudiante {
    examen_id: number;
    titulo: string | null;
    instrucciones: string | null;
    materia: string | null;
    docente: string | null;
    duracion_min: number | null;
    disponible_desde: string | null;
    disponible_hasta: string | null;
    total_preguntas: number;
    estado_disponibilidad: 'disponible';
    bloquear_primer_cambio_pestana?: boolean;
    paralelos_rendicion: {
        paralelo_id: number;
        nombre_paralelo: string;
    }[];
}

/** Rendición activa iniciada o recuperada por el estudiante autenticado. */
export interface RendicionEstudiante {
    examen_id: number;
    paralelo_id: number;
    estado: 'en_curso';
    fecha_inicio: string | null;
    preguntas: {
        pregunta_id: number;
        orden: number;
    }[];
    recuperada: boolean;
}

export type EstadoRespuestaPregunta = 'respondida' | 'pendiente';

export interface OpcionRendicionEstudiante {
    nro_opcion: number;
    texto_opcion: string;
}

export interface FormulaPermitidaRendicion {
    formula_id: number;
    expresion: string;
}

export interface ModeloPermitidoRendicion {
    modelo_id: number;
    nombre: string;
    descripcion: string | null;
    variables: Record<string, unknown>;
    formulas_permitidas: FormulaPermitidaRendicion[];
}

export interface ProcedimientoRendicion {
    modelo_id: number;
    valores: Record<string, unknown>;
    resultado_final: string | null;
    formula_ids: number[];
}

/** Payload de procedimiento aceptado por el DTO de guardado del backend. */
export interface GuardarProcedimientoRendicion {
    modelo_id: number;
    formula_ids: number[];
    valores: Record<string, unknown>;
    resultado_final?: string;
}

export interface IncisoRendicionEstudiante {
    letra: string;
    enunciado_inciso: string;
    tipo_respuesta: string;
    opciones: OpcionRendicionEstudiante[];
    /** Respuesta ya guardada por el estudiante; ausente si aún no responde. */
    respuesta?: RespuestaRendicion;
    modelos_permitidos?: ModeloPermitidoRendicion[];
    procedimiento?: ProcedimientoRendicion | null;
}

export interface PreguntaRendicionEstudiante {
    pregunta_id: number;
    orden: number;
    enunciado: string;
    /** El docente pide foto del procedimiento en esta pregunta. */
    requiere_procedimiento?: boolean;
    tipo_respuesta: string | null;
    incisos: IncisoRendicionEstudiante[];
    estado_respuesta: EstadoRespuestaPregunta;
}

export interface PreguntasRendicionEstudiante {
    examen_id: number;
    preguntas: PreguntaRendicionEstudiante[];
}

export type RespuestaRendicion =
    | { opciones: number[] }
    | { respuesta_texto: string };

export interface RespuestaGuardadaEstudiante {
    examen_id: number;
    pregunta_id: number;
    letra: string;
    estado_respuesta: EstadoRespuestaPregunta;
    guardado_en: string;
}

/** Respuesta de finalizar manualmente una rendición (HU-26). */
export interface RendicionFinalizadaEstudiante {
    examen_id: number;
    estado: 'enviada' | 'corregida';
    fecha_envio: string | null;
}

/** Estado de la rendición tal como lo informa el backend. */
export type EstadoRendicionEstudiante =
    | 'en_curso'
    | 'enviada'
    | 'corregida'
    | string;

/**
 * Resumen de la rendición del estudiante para una evaluación
 * (GET /examenes/estudiante/rendiciones). Solo existe si ya la inició.
 */
export interface RendicionResumenEstudiante {
    examen_id: number;
    estado: EstadoRendicionEstudiante;
    bloqueada_seguridad: boolean;
    fecha_envio: string | null;
}

export interface Evaluacion {
    examen_id: number;
    titulo: string | null;
    instrucciones: string | null;
    estado: EstadoExamen;
    /** Fecha de disponibilidad (ISO). `null` mientras sea borrador. */
    fecha: string | null;
    modo_seleccion: ModoSeleccion;

    orden_preguntas: OrdenPreguntas;
    duracion_min: number | null;
    /** Puntaje total definido por el docente en el paso 3. */
    puntaje_total: number | null;
    /** ISO (UTC). `null` mientras no se configure. */
    disponible_desde: string | null;
    disponible_hasta: string | null;
    modo_entrega_nota: ModoEntregaNota;
    bloquear_primer_cambio_pestana?: boolean;
    modo_asignacion: ModoAsignacion;

    materia: {
        materia_id: number;
        nombre: string;
    } | null;

    semestre: {
        semestre_id: number;
        gestion: string;
    };

    paralelos: {
        paralelo_id: number;
        nombre_paralelo: string;
    }[];

    total_preguntas: number;
    total_inscritos: number;

    /**
     * ISO de la publicación autorizada de respuestas correctas.
     * `null` mientras el docente no las publique.
     */
    resultados_publicados_en: string | null;
}

export interface CreateEvaluacionDto {
    titulo: string;
    materia_id: number;
    semestre_id: number;
    paralelo_id: number;
    instrucciones?: string;
}

/** Lo que devuelve `POST /examenes` (la evaluación recién creada). */
export interface EvaluacionCreada {
    examen_id: number;
    titulo: string | null;
    estado: EstadoExamen;
}

export interface CriterioTema {
    tema_id: number;
    /** Nivel común a las preguntas seleccionadas; `null` en criterios antiguos. */
    dificultad: DificultadPregunta | null;
    cantidad: number;
}

/** Detalle de una evaluación: incluye la selección de preguntas guardada. */
export interface EvaluacionDetalle extends Evaluacion {
    /** Preguntas elegidas en modo manual, en orden. */
    pregunta_ids: number[];
    /**
     * Detalle de las preguntas guardadas, en el mismo orden. Incluye las que
     * ya fueron dadas de baja para poder mostrarlas en el panel.
     */
    preguntas: PreguntaSeleccionada[];
    /** Criterios guardados en modo aleatorio. */
    criterios: CriterioTema[];
}

/** Inciso del banco con su puntaje máximo. */
export interface IncisoBanco {
    letra: string;
    puntaje_max: number;
}

/** Inciso con el peso que tiene dentro de una evaluación concreta. */
export interface IncisoPuntajeEvaluacion extends IncisoBanco {
    /** Peso del inciso en la escala de la evaluación. */
    puntaje: number;
}

export interface PreguntaBanco {
    pregunta_id: number;
    enunciado: string;
    dificultad: DificultadPregunta | null;
    /** Valor crudo del backend (ej. "opcion_unica"); ver `tipos-pregunta.ts`. */
    tipo_respuesta: string | null;
    /** Puntaje de la pregunta: suma de los puntajes máximos de sus incisos. */
    puntos: number;
    /** En cuántas otras evaluaciones ya se usó. */
    usada_en: number;
    /** Incisos del banco; se usa para desglosar el puntaje de la evaluación. */
    incisos?: IncisoBanco[];
    tema: {
        tema_id: number;
        nombre_tema: string;
    };
    materia: {
        materia_id: number;
        nombre: string;
    };
}

/** Pregunta del banco ya guardada en una evaluación (puede estar inactiva). */
export interface PreguntaSeleccionada extends PreguntaBanco {
    /** `false` si la pregunta se dio de baja después de guardarse. */
    activo: boolean;
    /**
     * Puntaje propio de la pregunta en esta evaluación. `null` en evaluaciones
     * antiguas; en ese caso se propone un reparto equitativo del total.
     */
    puntaje: number | null;
    /** Pesos por inciso guardados en esta evaluación; `null` si no hay desglose. */
    puntajes_incisos?: Record<string, number> | null;
    /** Incisos con su máximo de banco y el peso efectivo en la evaluación. */
    incisos?: IncisoPuntajeEvaluacion[];
    /** Cantidad de incisos de la pregunta (lo devuelve `GET /examenes/:id/resumen`). */
    total_incisos?: number;
    /** Incisos cuyo `puntaje_max` no es mayor que 0. */
    incisos_sin_puntaje?: number;
}

export interface TemaBanco {
    tema_id: number;
    nombre_tema: string;
    /** Preguntas activas disponibles en ese tema. */
    disponibles: number;
}

export interface BancoEvaluacion {
    materia_id: number;
    /** Total de preguntas del docente, de todas sus materias. */
    total_banco: number;
    preguntas: PreguntaBanco[];
    temas: TemaBanco[];
}

/** Puntaje que el docente asigna a una pregunta de la evaluación. */
export interface PuntajePreguntaSeleccion {
    pregunta_id: number;
    /** Número positivo con un máximo de 2 decimales. */
    puntaje: number;
    /**
     * Desglose del puntaje entre los incisos. Solo se envía para preguntas con
     * más de un inciso; la suma debe coincidir con `puntaje`.
     */
    incisos?: IncisoPuntajeSeleccion[];
}

/** Peso que recibe un inciso dentro del puntaje de su pregunta. */
export interface IncisoPuntajeSeleccion {
    letra: string;
    /** Número positivo con un máximo de 2 decimales. */
    puntaje: number;
}

export type GuardarSeleccionDto =
    | {
        modo_seleccion: 'manual';
        pregunta_ids: number[];
        /** Puntaje asignado a cada pregunta; el paso 3 lo redistribuye. */
        puntajes?: PuntajePreguntaSeleccion[];
    }
    | { modo_seleccion: 'aleatorio'; criterios: CriterioTema[] };

/** Puntaje uniforme que recibe cada pregunta de un tema aleatorio. */
export interface PuntajeTemaSeleccion {
    tema_id: number;
    /** Número positivo con un máximo de 6 decimales. */
    puntaje: number;
}

/**
 * Puntajes propios de las preguntas ya seleccionadas (paso 2 y paso 5).
 * En modo manual se envían los puntajes por pregunta; en aleatorio, el valor
 * uniforme de cada tema.
 */
export type GuardarPuntajesDto =
    | {
        /**
         * Lista de puntajes. Las preguntas omitidas conservan su valor
         * guardado; la suma resultante no puede superar el total configurado.
         */
        puntajes: PuntajePreguntaSeleccion[];
    }
    | {
        /**
         * Puntaje de cada pregunta por tema. Debe incluir todos los temas y la
         * suma de los totales por tema debe coincidir con el total configurado.
         */
        puntajes_temas: PuntajeTemaSeleccion[];
    };

export interface SeleccionGuardada {
    modo_seleccion: ModoSeleccion;
    pregunta_ids: number[];
    criterios: CriterioTema[];
    total_preguntas: number;
}

export interface UpdateEvaluacionDto {
    titulo?: string;
    materia_id?: number;
    semestre_id?: number;
    paralelo_id?: number;
    instrucciones?: string;
}

export interface EvaluacionActualizada extends EvaluacionDetalle {
    /** `true` si al cambiar de materia se borraron los criterios por tema. */
    criterios_reiniciados: boolean;
    /** `true` si al cambiar de materia se borraron las preguntas seleccionadas. */
    preguntas_reiniciadas: boolean;
}

export interface GuardarConfiguracionDto {
    orden_preguntas: OrdenPreguntas;
    duracion_min: number;
    disponible_desde: string;
    disponible_hasta: string;
    modo_entrega_nota: ModoEntregaNota;
    /** Número positivo con un máximo de 2 decimales. */
    puntaje_total: number;
    bloquear_primer_cambio_pestana?: boolean;
}

/* ------------------------------------------------------------------ */
/* Paso 4: Asignación                                                  */
/* ------------------------------------------------------------------ */

export interface AsignacionEstudiante {
    estudiante_id: number;
    nombre_completo: string;
    correo_institucional: string;
    /** `true` si ya está elegido en modo "estudiantes específicos". */
    seleccionado: boolean;
}

export interface AsignacionParalelo {
    paralelo_id: number;
    nombre_paralelo: string;
    total_estudiantes: number;
    /** `true` si el paralelo ya está vinculado a la evaluación. */
    seleccionado: boolean;
    estudiantes: AsignacionEstudiante[];
}

/** Lo que devuelve `GET /examenes/:id/asignacion`. */
export interface AsignacionDisponible {
    examen_id: number;
    estado: EstadoExamen;
    modo_asignacion: ModoAsignacion;
    materia: {
        materia_id: number;
        nombre: string;
    } | null;
    semestre: {
        semestre_id: number;
        gestion: string;
    };
    paralelos: AsignacionParalelo[];
}

export type GuardarAsignacionDto =
    | { modo_asignacion: 'paralelos'; paralelo_ids: number[] }
    | { modo_asignacion: 'estudiantes'; estudiante_ids: number[] };

export interface AsignacionGuardada {
    modo_asignacion: ModoAsignacion;
    total_estudiantes: number;
}

/* ------------------------------------------------------------------ */
/* Paso 5: Resumen y publicación                                       */
/* ------------------------------------------------------------------ */

export interface CriterioResumen {
    tema_id: number;
    nombre_tema: string;
    /** Nivel común a las preguntas del criterio; `null` en criterios antiguos. */
    dificultad: DificultadPregunta | null;
    /** Cantidad definitiva (o prevista, en borrador) por estudiante. */
    cantidad: number;
}

/** De dónde salen los puntajes mostrados en el resumen. */
export type OrigenPuntajesResumen =
    | 'seleccion'
    | 'calculo_previo'
    | 'instantanea';

export type MotivoPuntajeNoGarantizado =
    | 'sin_criterios'
    | 'cantidad_invalida'
    | 'candidatas_insuficientes'
    | 'puntajes_no_uniformes'
    | 'pregunta_sin_puntaje'
    | 'sin_instantanea'
    | 'instantanea_invalida';

export interface IncisoPuntajeResumen {
    letra: string;
    puntaje_max: number | null;
}

/** Pregunta del pool con su puntaje máximo. */
export interface PreguntaPoolResumen {
    pregunta_id: number;
    tema_id: number;
    /** `null` cuando la fuente es la instantánea (no guarda el enunciado). */
    enunciado: string | null;
    puntaje_maximo: number | null;
    incisos: IncisoPuntajeResumen[];
}

export interface TemaPuntajeResumen {
    tema_id: number;
    nombre_tema: string;
    /** Preguntas activas que pueden entrar en el pool. */
    cantidad_candidatas: number;
    /** Preguntas que recibe cada estudiante del tema. */
    cantidad_seleccionada: number;
    /**
     * Puntaje máximo por estudiante para el tema. En borrador aleatorio es el
     * valor garantizado; en publicado es el valor definitivo.
     */
    puntaje_maximo: number | null;
    garantizado: boolean;
    motivo: MotivoPuntajeNoGarantizado | null;
    detalle: string | null;
    /**
     * Puntaje uniforme de cada pregunta del tema. En modo aleatorio se puede
     * editar en el paso 5; en manual es `null`.
     */
    puntaje_por_pregunta?: number | null;
}

export interface ResumenPuntajes {
    origen: OrigenPuntajesResumen;
    /** `true` si `puntaje_total` puede mostrarse sin riesgo de ser falso. */
    disponible: boolean;
    /** Puntaje máximo (o definitivo) por estudiante. */
    puntaje_total: number | null;
    temas: TemaPuntajeResumen[];
    preguntas: PreguntaPoolResumen[];
    preguntas_sin_puntaje: PreguntaSinPuntajeResumen[];
    /** Motivo global cuando el total no está disponible. */
    motivo: MotivoPuntajeNoGarantizado | null;
    detalle: string | null;
}

export type MotivoPreguntaSinPuntaje =
    | 'sin_incisos'
    | 'inciso_sin_puntaje'
    | 'puntaje_no_finito';

export interface PreguntaSinPuntajeResumen {
    pregunta_id: number;
    enunciado: string;
    motivo: MotivoPreguntaSinPuntaje;
}

export interface EstudianteAsignadoResumen {
    estudiante_id: number;
    nombre_completo: string;
}

/** Lo que devuelve `GET /examenes/:id/resumen`. */
export interface ResumenEvaluacion extends Omit<EvaluacionDetalle, 'criterios'> {
    /** Criterios aleatorios con el nombre del tema. */
    criterios: CriterioResumen[];
    estudiantes_asignados: EstudianteAsignadoResumen[];
    total_estudiantes: number;
    /**
     * Puntajes del borrador (cálculo previo) o de la instantánea publicada.
     * El campo `origen` distingue datos previos de definitivos.
     */
    puntajes: ResumenPuntajes;
}

/** Motivo por el que no se puede publicar y paso del asistente que lo corrige. */
export interface ProblemaPublicacion {
    paso: number;
    mensaje: string;
}

export interface EvaluacionPublicada {
    examen_id: number;
    estado: EstadoExamen;
}

/** Lo que devuelve `POST /examenes/:id/respuestas/publicar`. */
export interface PublicacionRespuestas {
    examen_id: number;
    /** ISO del momento en que se publicaron las respuestas. */
    resultados_publicados_en: string;
    /** `true` si ya estaban publicadas y la operación fue idempotente. */
    ya_publicadas: boolean;
}


// HU-43: eventos detectables, nunca prueba definitiva de uso de otra app.
export interface RespuestaEventoSeguridad {
    examen_id: number;
    tipo: 'pestana_oculta';
    evento_registrado: boolean;
    bloqueada_seguridad: boolean;
    bloqueada_seguridad_en: string | null;
}

export interface EventoSeguridadDocente {
    evento_id: number;
    tipo: string;
    fecha_hora: string;
}

export interface RendicionSeguridadDocente {
    estudiante_id: number;
    nombre_completo: string;
    estado: string;
    bloqueada_seguridad_en: string | null;
    eventos: EventoSeguridadDocente[];
    fecha_inicio?: string | null;
    fecha_envio?: string | null;
    fecha_limite?: string | null;

    vencida?: boolean;
    asignado_actualmente?: boolean;

    total_preguntas?: number;
    preguntas_respondidas?: number;
}
export interface ResumenSeguridadDocente {
    examen_id: number;
    titulo: string | null;
    bloquear_primer_cambio_pestana?: boolean;
    rendiciones: RendicionSeguridadDocente[];

    tiempo_servidor?: string;
    total_asignados?: number;

    estudiantes_sin_iniciar?: {
        estudiante_id: number;
        nombre_completo: string;
    }[];
}

/** Resultado de ampliar el tiempo de una evaluación publicada. */
export interface AmpliacionTiempoResultado {
    examen_id: number;
    duracion_min: number;
    disponible_hasta: string;
    /** Estudiantes que están rindiendo ahora y reciben el tiempo extra. */
    rendiciones_en_curso: number;
}

/** Evaluación nueva creada a partir de otra (siempre en borrador). */
export interface EvaluacionDuplicada {
    examen_id: number;
    titulo: string;
}



/** Foto del procedimiento que el estudiante adjunta a un inciso. */
export interface FotoProcedimiento {
    imagen_id: string;
    mime_type: string;
    bytes: number;
    /** ISO 8601. */
    creada_en: string;
}
