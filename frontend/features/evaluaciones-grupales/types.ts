export type Modalidad = 'documento' | 'preguntas' | 'mixta';
export type ModoRespuesta = 'colaborativa' | 'individual';
export type EstadoEvaluacionGrupal = 'borrador' | 'publicada';
export type EstadoVentana = 'borrador' | 'proxima' | 'abierta' | 'cerrada';
export type EstadoTarea = 'pendiente' | 'en_proceso' | 'completada';
export type EstadoIa = 'sin_solicitar' | 'procesando' | 'lista' | 'error';

/* ------------------------------ Docente ------------------------------ */

export interface ResumenEvaluacionGrupal {
    id: number;
    titulo: string;
    modalidad: Modalidad;
    modo_respuesta: ModoRespuesta;
    estado: EstadoEvaluacionGrupal;
    estado_ventana: EstadoVentana;
    integrantes_por_equipo: number;
    ver_otros_equipos: boolean;
    equipos_bloqueados: boolean;
    evaluacion_pares: boolean;
    ponderacion_grupal: number;
    disponible_desde: string | null;
    disponible_hasta: string | null;
    calificaciones_publicadas_en: string | null;
    paralelo_id: number;
    paralelo: string | null;
    materia: string | null;
    periodo: string | null;
}

export interface ItemListaEvaluacionGrupal extends ResumenEvaluacionGrupal {
    total_equipos: number;
    total_entregas: number;
    total_estudiantes: number;
}

export interface PreguntaGrupal {
    id: number;
    enunciado: string;
    puntaje: number;
    orden: number;
    modo_respuesta: ModoRespuesta;
}

export interface AvisoDocente {
    id: number;
    mensaje: string;
    fecha: string;
}

export interface GuiaDocumento {
    nombre: string;
    tamano_bytes: number;
}

export type SeccionGrupal = 'informacion' | 'actividad' | 'equipos' | 'configuracion' | 'resumen' | 'resultados';

export interface PasoPreparacion {
    clave: 'actividad' | 'equipos' | 'configuracion' | 'publicar';
    titulo: string;
    detalle: string;
    hecho: boolean;
    /** Página del asistente donde se completa el paso. */
    ruta: 'actividad' | 'equipos' | 'configuracion' | 'resumen';
}

export interface PreparacionEvaluacion {
    pasos: PasoPreparacion[];
    problemas: string[];
    advertencias: string[];
}

export interface DetalleEvaluacionGrupal extends ResumenEvaluacionGrupal {
    descripcion: string | null;
    instrucciones: string | null;
    rubrica: string | null;
    preguntas: PreguntaGrupal[];
    guia: GuiaDocumento | null;
    avisos: AvisoDocente[];
    preparacion: PreparacionEvaluacion;
    tiene_trabajo: boolean;
}

export interface DatosEvaluacionGrupal {
    titulo: string;
    descripcion: string | null;
    instrucciones: string | null;
    rubrica: string | null;
    modalidad: Modalidad;
    modo_respuesta: ModoRespuesta;
    integrantes_por_equipo: number;
    ver_otros_equipos: boolean;
    evaluacion_pares: boolean;
    ponderacion_grupal: number;
    disponible_desde: string | null;
    disponible_hasta: string | null;
}

export interface CrearEvaluacionGrupalDto extends DatosEvaluacionGrupal {
    paralelo_id: number;
}

export interface DatosDuplicacionGrupal {
    titulo: string;
    paralelo_id: number;
}

export interface PreguntaEditable {
    id?: number;
    enunciado: string;
    puntaje: number;
    modo_respuesta: ModoRespuesta;
}

export interface PersonaEquipo {
    estudiante_id: number;
    nombre_completo: string;
    correo: string;
}

export interface EquipoListado {
    id: number;
    nombre: string;
    integrantes: PersonaEquipo[];
}

export interface ListadoEquipos {
    equipos: EquipoListado[];
    sin_equipo: PersonaEquipo[];
    integrantes_por_equipo: number;
    equipos_bloqueados: boolean;
    advertencias: string[];
}

export interface ErrorIaDocumento {
    tipo: string;
    descripcion: string;
    ubicacion?: string;
}

export type EstadoEvidencia = 'encontrada' | 'ausente' | 'no_verificable';

export interface CriterioIa {
    nombre: string;
    puntos: number | null;
    maximo: number;
    estado: EstadoEvidencia;
    justificacion: string;
    cita: string | null;
}

/** Desglose por criterio de la propuesta de la IA. */
export interface DetalleIa {
    criterios: CriterioIa[];
    advertencias: string[];
    puntos_por_verificar: number;
    desglose: boolean;
}

export interface PropuestaIa {
    estado: EstadoIa;
    puntaje: number | null;
    valoracion: string | null;
    explicacion: string | null;
    errores: ErrorIaDocumento[];
    detalle: DetalleIa | null;
    confianza: number | null;
    modelo: string | null;
    mensaje_error: string | null;
    /** El docente ya aceptó la propuesta o la usó para calificar. */
    resuelta: boolean;
    desactualizada: boolean;
}

export interface SugerenciaPreguntas {
    porcentaje: number | null;
    calificadas: number;
    total: number;
}

export interface IntegranteSeguimiento extends PersonaEquipo {
    acciones: number;
    ultima_accion: string | null;
    tareas_asignadas: number;
    tareas_completadas: number;
    valoracion_companeros: number | null;
    cantidad_valoraciones: number;
    autoevaluacion: number | null;
    comentarios_recibidos: { de: string; puntaje: number; comentario: string }[];
    comentario_autoevaluacion: string | null;
    nota_individual: number | null;
    observaciones_individual: string | null;
    sugerencia_preguntas: SugerenciaPreguntas | null;
    ia_propuesta: { nota: number | null; observaciones: string } | null;
    /** Fecha en que entregó su parte individual; null si todavía no. */
    entrega_individual: string | null;
}

export interface RespuestaSeguimiento {
    id: number;
    estudiante_id: number | null;
    autor: string | null;
    texto: string;
    puntaje: number | null;
    retroalimentacion: string | null;
    actualizado_en: string;
}

export interface SeguimientoEquipo {
    evaluacion: {
        id: number;
        titulo: string;
        modalidad: Modalidad;
        modo_respuesta: ModoRespuesta;
        ponderacion_grupal: number;
        evaluacion_pares: boolean;
        estado_ventana: EstadoVentana;
        calificaciones_publicadas_en: string | null;
    };
    equipo: { id: number; nombre: string; entregado_en: string | null; entregado_por: string | null };
    integrantes: IntegranteSeguimiento[];
    tareas: TareaVista[];
    actividad: { id: number; estudiante: string | null; tipo: string; detalle: string; fecha: string }[];
    preguntas: {
        id: number;
        enunciado: string;
        puntaje_max: number;
        modo_respuesta: ModoRespuesta;
        respuestas: RespuestaSeguimiento[];
    }[];
    sugerencia_preguntas_equipo: SugerenciaPreguntas | null;
    total_puntos_preguntas: number;
    entrega: {
        nombre_archivo: string;
        tamano_bytes: number;
        entregado_en: string;
        entregado_por: string | null;
        version: number;
        tiene_texto: boolean;
    } | null;
    calificacion: {
        nota_grupal: number | null;
        observaciones: string | null;
        nota_origen: 'manual' | 'ia' | 'ia_editada' | null;
        /** Cuándo se guardó la nota oficial por última vez. */
        calificada_en: string | null;
        ia: PropuestaIa;
    };
}

export interface FilaCalificacion {
    estudiante_id: number;
    nombre_completo: string;
    equipo_id: number | null;
    equipo: string | null;
    entrego: boolean;
    nota_grupal: number | null;
    nota_individual: number | null;
    nota_final: number | null;
    valoracion_companeros: number | null;
    autoevaluacion: number | null;
}

export interface EquipoEstado {
    id: number;
    nombre: string;
    integrantes: number;
    entregado_en: string | null;
    tiene_documento: boolean;
    nota_grupal: number | null;
    ia_estado: EstadoIa;
    ia_resuelta: boolean;
    individuales_entregadas: number;
    individuales_con_nota: number;
}

export interface TablaCalificaciones {
    equipos: EquipoEstado[];
    evaluacion: {
        id: number;
        titulo: string;
        ponderacion_grupal: number;
        calificaciones_publicadas_en: string | null;
    };
    filas: FilaCalificacion[];
    resumen: { total: number; con_nota_final: number; pendientes: number; promedio: number | null };
}

/* ----------------------------- Estudiante ---------------------------- */

export interface TareaVista {
    id: number;
    titulo: string;
    /** Detalle completo de la tarea; separado del título. */
    descripcion: string | null;
    estado: EstadoTarea;
    asignada_a_id: number | null;
    asignada_a: string | null;
}

export interface ItemListaEstudiante {
    id: number;
    titulo: string;
    modalidad: Modalidad;
    materia: string | null;
    paralelo: string;
    disponible_desde: string | null;
    disponible_hasta: string | null;
    estado_ventana: EstadoVentana;
    equipo: { id: number; nombre: string } | null;
    entregado: boolean;
    calificaciones_publicadas: boolean;
    nota_final: number | null;
}

export interface EspacioTrabajo {
    yo: number;
    evaluacion: {
        id: number;
        titulo: string;
        descripcion: string | null;
        instrucciones: string | null;
        rubrica: string | null;
        modalidad: Modalidad;
        modo_respuesta: ModoRespuesta;
        evaluacion_pares: boolean;
        ponderacion_grupal: number;
        disponible_desde: string | null;
        disponible_hasta: string | null;
        estado_ventana: EstadoVentana;
        materia: string | null;
        paralelo: string;
        guia: GuiaDocumento | null;
    };
    avisos?: AvisoDocente[];
    /** Parte individual: respuestas individuales y valoración del equipo. */
    individual?: { aplica: boolean; entregada_en: string | null };
    /** null = todavía no te asignaron a un equipo. */
    equipo: {
        id: number;
        nombre: string;
        /** Con valor, el equipo ya hizo la entrega final y el trabajo está bloqueado. */
        entregado: { en: string; por: string | null } | null;
        integrantes: { estudiante_id: number; nombre_completo: string; soy_yo: boolean }[];
    } | null;
    otros_equipos?: { id: number; nombre: string; integrantes: string[] }[];
    tareas?: TareaVista[];
    actividad?: { id: number; estudiante: string | null; detalle: string; fecha: string }[];
    preguntas?: {
        id: number;
        enunciado: string;
        puntaje: number;
        orden: number;
        modo_respuesta: ModoRespuesta;
        respuesta: {
            texto: string;
            version: number;
            actualizado_en: string;
            actualizado_por: string | null;
            puntaje: number | null;
            retroalimentacion: string | null;
        } | null;
    }[];
    entrega?: {
        nombre_archivo: string;
        tamano_bytes: number;
        entregado_en: string;
        entregado_por: string | null;
        version: number;
    } | null;
    valoraciones?: {
        habilitada: boolean;
        integrantes: {
            evaluado_id: number;
            nombre_completo: string;
            soy_yo: boolean;
            puntaje: number | null;
            comentario: string | null;
        }[];
    };
    calificacion?: {
        nota_grupal: number | null;
        nota_individual: number | null;
        nota_final: number | null;
        observaciones_equipo: string | null;
        observaciones_individual: string | null;
    } | null;
    aviso?: string | null;
}

export interface RespuestaGuardada {
    pregunta_id: number;
    texto: string;
    version: number;
    actualizado_en: string;
}

/** Lo que cada bloque de un paso ofrece al botón «Siguiente». */
export interface GuardadoPaso {
    /** Valida y guarda. Devuelve false si no se pudo, para no avanzar. */
    guardar: () => Promise<boolean>;
}
