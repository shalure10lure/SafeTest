import type { BorradorCodigo, BorradorCodigoGuardado, EjercicioCodigoEstudiante, ResultadoConsolaCodigo, SolicitudCodigo } from '@/features/programacion/types';
import { BaseService } from '@/services/api/base.service';
import type { RecursoPregunta } from '@/features/preguntas/types';

import type {
    AmpliacionTiempoResultado,
    EvaluacionDuplicada,
    AsignacionDisponible,
    AsignacionGuardada,
    BancoEvaluacion,
    CreateEvaluacionDto,
    Evaluacion,
    EvaluacionAsignada,
    EvaluacionActualizada,
    EvaluacionCreada,
    EvaluacionDetalle,
    EvaluacionPublicada,
    GuardarAsignacionDto,
    GuardarConfiguracionDto,
    GuardarProcedimientoRendicion,
    GuardarPuntajesDto,
    GuardarSeleccionDto,
    RespuestaEventoSeguridad,
    ResumenSeguridadDocente,
    InstruccionesEvaluacionEstudiante,
    PublicacionRespuestas,
    PreguntasRendicionEstudiante,
    RendicionEstudiante,
    RendicionFinalizadaEstudiante,
    RendicionResumenEstudiante,
    RespuestaGuardadaEstudiante,
    RespuestaRendicion,
    ResumenEvaluacion,
    SeleccionGuardada,
    UpdateEvaluacionDto,
} from '../types';

class EvaluacionesService extends BaseService {
    constructor() {
        super('/examenes');
    }

    getAll() {
        return this.get<Evaluacion[]>('');
    }

    getAsignadasEstudiante() {
        return this.get<EvaluacionAsignada[]>('/estudiante/evaluaciones');
    }

    /** Estado de las rendiciones del estudiante (en curso, entregada, bloqueada). */
    getRendicionesEstudiante() {
        return this.get<RendicionResumenEstudiante[]>(
            '/estudiante/rendiciones',
        );
    }

    getInstruccionesEstudiante(id: number) {
        return this.get<InstruccionesEvaluacionEstudiante>(
            `/${id}/estudiante/instrucciones`,
        );
    }

    iniciarORecuperarRendicion(id: number, paraleloId: number) {
        return this.post<RendicionEstudiante, { paralelo_id: number }>(
            `/${id}/estudiante/rendicion`,
            { paralelo_id: paraleloId },
        );
    }

    getPreguntasRendicion(id: number) {
        return this.get<PreguntasRendicionEstudiante>(
            `/${id}/estudiante/rendicion/preguntas`,
        );
    }

    /** Fórmulas, tablas e imágenes de una pregunta de la rendición en curso. */
    getRecursosPreguntaRendicion(id: number, preguntaId: number) {
        return this.get<RecursoPregunta[]>(
            `/${id}/estudiante/rendicion/preguntas/${preguntaId}/recursos`,
        );
    }

    /** Descarga la imagen como Blob: el endpoint exige el token de sesión. */
    getImagenRecursoRendicion(id: number, preguntaId: number, recurso: string) {
        return this.get<Blob>(
            `/${id}/estudiante/rendicion/preguntas/${preguntaId}/recursos/${encodeURIComponent(recurso)}/archivo`,
            { responseType: 'blob' },
        );
    }

    obtenerCodigoRendicion(id: number, preguntaId: number, letra: string) {
        return this.get<EjercicioCodigoEstudiante>(`/${id}/estudiante/rendicion/codigo/${preguntaId}/${encodeURIComponent(letra)}`);
    }

    guardarCodigoRendicion(id: number, preguntaId: number, letra: string, borrador: BorradorCodigo) {
        return this.patch<BorradorCodigoGuardado, BorradorCodigo>(`/${id}/estudiante/rendicion/codigo/${preguntaId}/${encodeURIComponent(letra)}`, borrador);
    }

    ejecutarCodigoRendicion(id: number, preguntaId: number, letra: string, solicitud: SolicitudCodigo) {
        return this.post<ResultadoConsolaCodigo, SolicitudCodigo>(`/${id}/estudiante/rendicion/codigo/${preguntaId}/${encodeURIComponent(letra)}/ejecutar`, solicitud, { timeout: 45_000 });
    }

    guardarRespuestaRendicion(
        id: number,
        preguntaId: number,
        letra: string,
        respuesta: RespuestaRendicion | GuardarProcedimientoRendicion,
    ) {
        return this.patch<
            RespuestaGuardadaEstudiante,
            RespuestaRendicion | GuardarProcedimientoRendicion
        >(
            `/${id}/estudiante/rendicion/respuestas/${preguntaId}/${encodeURIComponent(letra)}`,
            respuesta,
        );
    }

    /** Finaliza el intento en curso; el backend conserva las respuestas. */
    finalizarRendicion(id: number) {
        return this.post<RendicionFinalizadaEstudiante, Record<string, never>>(
            `/${id}/estudiante/rendicion/finalizar`,
            {},
        );
    }

    // HU-43: el estudiante envía el evento vinculado a su JWT.
    registrarCambioPestana(id: number) {
        return this.post<RespuestaEventoSeguridad, { tipo: 'pestana_oculta' }>(
            `/${id}/estudiante/rendicion/seguridad/eventos`,
            { tipo: 'pestana_oculta' },
        );
    }

    // HU-43: revisión y desbloqueo, solo para el docente propietario.
    getSeguridadRendiciones(id: number) {
        return this.get<ResumenSeguridadDocente>(`/${id}/seguridad/rendiciones`);
    }

    /** Amplía la duración y/o el cierre de una evaluación publicada (solo aumenta). */
    ampliarTiempo(
        id: number,
        datos: { duracion_min?: number; disponible_hasta?: string },
    ) {
        return this.patch<
            AmpliacionTiempoResultado,
            { duracion_min?: number; disponible_hasta?: string }
        >(`/${id}/tiempo`, datos);
    }

    /** Crea un borrador nuevo a partir de una evaluación existente. */
    duplicar(id: number) {
        return this.post<EvaluacionDuplicada, Record<string, never>>(
            `/${id}/duplicar`,
            {},
        );
    }

    desbloquearRendicion(id: number, estudianteId: number) {
        return this.patch<{ desbloqueada: boolean }, Record<string, never>>(
            `/${id}/seguridad/rendiciones/${estudianteId}/desbloquear`,
            {},
        );
    }

    getById(id: number) {
        return this.get<EvaluacionDetalle>(`/${id}`);
    }

    create(data: CreateEvaluacionDto) {
        return this.post<EvaluacionCreada, CreateEvaluacionDto>('', data);
    }

    update(id: number, data: UpdateEvaluacionDto) {
        return this.patch<EvaluacionActualizada, UpdateEvaluacionDto>(
            `/${id}`,
            data,
        );
    }

    /** Banco de preguntas del docente; por defecto, el de la materia de la evaluación. */
    getBanco(id: number, materiaId?: number | null) {
        return this.get<BancoEvaluacion>(
            `/${id}/banco`,
            materiaId ? { params: { materia_id: materiaId } } : undefined,
        );
    }

    guardarSeleccion(id: number, data: GuardarSeleccionDto) {
        return this.put<SeleccionGuardada, GuardarSeleccionDto>(
            `/${id}/preguntas`,
            data,
        );
    }

    /** Actualiza los puntajes de preguntas ya seleccionadas (paso 2 o paso 5). */
    guardarPuntajes(id: number, data: GuardarPuntajesDto) {
        return this.put<EvaluacionDetalle, GuardarPuntajesDto>(
            `/${id}/puntajes`,
            data,
        );
    }

    guardarConfiguracion(id: number, data: GuardarConfiguracionDto) {
        return this.put<EvaluacionDetalle, GuardarConfiguracionDto>(
            `/${id}/configuracion`,
            data,
        );
    }

    /** Paralelos (con sus estudiantes) que se pueden asignar a la evaluación. */
    getAsignacion(id: number) {
        return this.get<AsignacionDisponible>(`/${id}/asignacion`);
    }

    guardarAsignacion(id: number, data: GuardarAsignacionDto) {
        return this.put<AsignacionGuardada, GuardarAsignacionDto>(
            `/${id}/asignacion`,
            data,
        );
    }

    /** Datos completos para revisar antes de publicar (paso 5). */
    getResumen(id: number) {
        return this.get<ResumenEvaluacion>(`/${id}/resumen`);
    }

    publicar(id: number) {
        return this.post<EvaluacionPublicada, Record<string, never>>(
            `/${id}/publicar`,
            {},
        );
    }

    /** Publica las respuestas correctas de una evaluación ya publicada. */
    publicarRespuestas(id: number) {
        return this.post<PublicacionRespuestas, Record<string, never>>(
            `/${id}/respuestas/publicar`,
            {},
        );
    }
    registrarEventoSeguridad(
        id: number,
        tipo: 'pestana_oculta' | 'ventana_sin_foco',
    ) {
        return this.post<
            {
                examen_id: number;
                tipo: 'pestana_oculta' | 'ventana_sin_foco';
                evento_registrado: boolean;
                bloqueada_seguridad: boolean;
                bloqueada_seguridad_en: string | null;
            },
            { tipo: 'pestana_oculta' | 'ventana_sin_foco' }
        >(`/${id}/estudiante/rendicion/seguridad/eventos`, { tipo });
    }
}

export const evaluacionesService = new EvaluacionesService();




