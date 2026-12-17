import apiClient from '@/lib/axios/client';
import { BaseService } from '@/services/api/base.service';

import type {
    CrearEvaluacionGrupalDto,
    DatosAsignacionesPresenciales,
    DatosEvaluacionGrupal,
    DetalleEvaluacionGrupal,
    GuardarSeleccionPresencial,
    CalificacionesPresencial,
    ItemListaEvaluacionGrupal,
    ListadoEquipos,
    PreguntaEditable,
    SeleccionPresencial,
    SeguimientoPresencialDocente,
    SeguimientoEquipo,
    TablaCalificaciones,
} from '../types';

class EvaluacionesGrupalesService extends BaseService {
    constructor() {
        super('/evaluaciones-grupales');
    }

    listar() {
        return this.get<ItemListaEvaluacionGrupal[]>('');
    }

    crear(datos: CrearEvaluacionGrupalDto) {
        return this.post<{ evaluacion_grupal_id: number }, CrearEvaluacionGrupalDto>('', datos);
    }

    obtener(id: number) {
        return this.get<DetalleEvaluacionGrupal>(`/${id}`);
    }

    actualizar(id: number, datos: Partial<DatosEvaluacionGrupal> & { equipos_bloqueados?: boolean; aviso_docente?: string; motivo_correccion?: string }) {
        return this.put<DetalleEvaluacionGrupal, typeof datos>(`/${id}`, datos);
    }

    eliminar(id: number) {
        return this.delete<void>(`/${id}`);
    }

    guardarPreguntas(id: number, preguntas: PreguntaEditable[], motivo_correccion?: string) {
        return this.put<DetalleEvaluacionGrupal, { preguntas: PreguntaEditable[]; motivo_correccion?: string }>(
            `/${id}/preguntas`,
            { preguntas, motivo_correccion },
        );
    }

    duplicar(id: number, datos: { paralelo_id?: number; titulo?: string }) {
        return this.post<{ evaluacion_grupal_id: number }, typeof datos>(`/${id}/duplicar`, datos);
    }

    subirGuia(id: number, archivo: File, motivo_correccion?: string) {
        const formulario = new FormData();
        formulario.append('archivo', archivo);
        if (motivo_correccion) formulario.append('motivo_correccion', motivo_correccion);

        return this.post<DetalleEvaluacionGrupal, FormData>(`/${id}/guia`, formulario, {
            headers: { 'Content-Type': undefined },
            timeout: 60000,
        });
    }

    quitarGuia(id: number, motivo_correccion?: string) {
        return this.delete<DetalleEvaluacionGrupal>(`/${id}/guia`, motivo_correccion ? { params: { motivo_correccion } } : undefined);
    }

    descargarGuia(id: number, nombre: string) {
        return descargarArchivo(`/evaluaciones-grupales/${id}/guia/archivo`, nombre);
    }

    reabrirIndividual(id: number, estudianteId: number) {
        return this.post<SeguimientoEquipo, Record<string, never>>(`/${id}/estudiantes/${estudianteId}/reabrir-individual`, {});
    }

    publicar(id: number) {
        return this.post<DetalleEvaluacionGrupal, Record<string, never>>(`/${id}/publicar`, {});
    }

    despublicar(id: number) {
        return this.post<DetalleEvaluacionGrupal, Record<string, never>>(`/${id}/despublicar`, {});
    }

    /* ---- Equipos ---- */

    equipos(id: number) {
        return this.get<ListadoEquipos>(`/${id}/equipos`);
    }

    formarEquipos(id: number, rehacer: boolean) {
        return this.post<ListadoEquipos, { rehacer: boolean }>(`/${id}/equipos/automaticos`, { rehacer });
    }

    crearEquipo(id: number, datos: { nombre?: string; estudiante_ids?: number[] }) {
        return this.post<ListadoEquipos, typeof datos>(`/${id}/equipos`, datos);
    }

    renombrarEquipo(id: number, equipoId: number, nombre: string) {
        return this.put<ListadoEquipos, { nombre: string }>(`/${id}/equipos/${equipoId}`, { nombre });
    }

    eliminarEquipo(id: number, equipoId: number) {
        return this.delete<ListadoEquipos>(`/${id}/equipos/${equipoId}`);
    }

    moverIntegrante(id: number, equipoId: number, estudianteId: number) {
        return this.post<ListadoEquipos, { estudiante_id: number }>(
            `/${id}/equipos/${equipoId}/integrantes`,
            { estudiante_id: estudianteId },
        );
    }

    quitarIntegrante(id: number, equipoId: number, estudianteId: number) {
        return this.delete<ListadoEquipos>(`/${id}/equipos/${equipoId}/integrantes/${estudianteId}`);
    }

    /* ---- Seguimiento y notas ---- */

    seguimiento(id: number, equipoId: number) {
        return this.get<SeguimientoEquipo>(`/${id}/equipos/${equipoId}/seguimiento`);
    }

    calificarEquipo(id: number, equipoId: number, nota_grupal: number, observaciones: string) {
        return this.put<SeguimientoEquipo, { nota_grupal: number; observaciones: string }>(
            `/${id}/equipos/${equipoId}/calificacion`,
            { nota_grupal, observaciones },
        );
    }

    calificarIndividual(id: number, estudianteId: number, nota_individual: number, observaciones: string) {
        return this.put<SeguimientoEquipo, { nota_individual: number; observaciones: string }>(
            `/${id}/estudiantes/${estudianteId}/calificacion`,
            { nota_individual, observaciones },
        );
    }

    generarPreguntas(id: number, cantidad: number) {
        return this.post<{ enunciado: string; sin_evidencia: boolean }[], { cantidad: number }>(`/${id}/preguntas-ia`, { cantidad });
    }

    bancoPreguntas(id: number, buscar: string) {
        return this.get<{ id: number; enunciado: string }[]>(`/${id}/banco-preguntas?buscar=${encodeURIComponent(buscar)}`);
    }

    obtenerSeleccion(id: number) {
        return this.get<SeleccionPresencial>(`/${id}/seleccion`);
    }

    guardarSeleccion(id: number, datos: GuardarSeleccionPresencial) {
        return this.put<SeleccionPresencial, GuardarSeleccionPresencial>(`/${id}/seleccion`, datos);
    }

    asignaciones(id: number) {
        return this.get<DatosAsignacionesPresenciales>(`/${id}/asignaciones`);
    }

    seguimientoPresencial(id: number) {
        return this.get<SeguimientoPresencialDocente>(`/${id}/presencial/seguimiento`);
    }

    calificacionesPresencial(id: number) {
        return this.get<CalificacionesPresencial>(`/${id}/presencial/calificaciones`);
    }

    calificarRespuestaPresencial(
        id: number,
        respuestaId: number,
        datos: { version: number; puntaje: number; retroalimentacion?: string | null },
    ) {
        return this.put<SeguimientoPresencialDocente, typeof datos>(
            `/${id}/presencial/respuestas/${respuestaId}/calificacion`,
            datos,
        );
    }

    solicitarCorreccionIaPresencial(id: number, respuestaId: number) {
        return this.post<{ respuesta_id: number; estado_correccion: string }, Record<string, never>>(
            `/${id}/presencial/respuestas/${respuestaId}/ia`,
            {},
        );
    }

    editarPropuestaIaPresencial(
        id: number,
        respuestaId: number,
        datos: { version: number; puntaje: number; retroalimentacion?: string | null },
    ) {
        return this.put<SeguimientoPresencialDocente, typeof datos>(
            `/${id}/presencial/respuestas/${respuestaId}/ia`,
            datos,
        );
    }

    aceptarPropuestaIaPresencial(
        id: number,
        respuestaId: number,
        datos: { version: number; puntaje: number; retroalimentacion?: string | null },
    ) {
        return this.post<SeguimientoPresencialDocente, typeof datos>(
            `/${id}/presencial/respuestas/${respuestaId}/ia/aceptar`,
            datos,
        );
    }

    descartarPropuestaIaPresencial(id: number, respuestaId: number, version: number) {
        return this.post<SeguimientoPresencialDocente, { version: number }>(
            `/${id}/presencial/respuestas/${respuestaId}/ia/descartar`,
            { version },
        );
    }

    async cargarFotoRespuestaPresencial(
        id: number,
        respuestaId: number,
        imagenId: string,
    ): Promise<string> {
        const respuesta = await apiClient.get<Blob>(
            `/evaluaciones-grupales/${id}/presencial/respuestas/${respuestaId}/fotos/${encodeURIComponent(imagenId)}/archivo`,
            { responseType: 'blob' },
        );
        return URL.createObjectURL(respuesta.data);
    }

    publicarCalificacionesPresencial(id: number) {
        return this.post<CalificacionesPresencial, Record<string, never>>(
            `/${id}/presencial/calificaciones/publicar`,
            {},
        );
    }

    ocultarCalificacionesPresencial(id: number) {
        return this.post<CalificacionesPresencial, Record<string, never>>(
            `/${id}/presencial/calificaciones/ocultar`,
            {},
        );
    }

    proponerIndividual(id: number, estudianteId: number) {
        return this.post<SeguimientoEquipo, Record<string, never>>(`/${id}/estudiantes/${estudianteId}/ia`, {});
    }

    descartarIndividual(id: number, estudianteId: number) {
        return this.post<SeguimientoEquipo, Record<string, never>>(`/${id}/estudiantes/${estudianteId}/ia/descartar`, {});
    }

    calificarRespuesta(id: number, respuestaId: number, puntaje: number, retroalimentacion: string) {
        return this.put<SeguimientoEquipo, { puntaje: number; retroalimentacion: string }>(
            `/${id}/respuestas/${respuestaId}/calificacion`,
            { puntaje, retroalimentacion },
        );
    }

    reabrirEntrega(id: number, equipoId: number) {
        return this.post<SeguimientoEquipo, Record<string, never>>(`/${id}/equipos/${equipoId}/reabrir`, {});
    }

    solicitarIa(id: number, equipoId: number) {
        return this.post<SeguimientoEquipo, Record<string, never>>(`/${id}/equipos/${equipoId}/ia`, {});
    }

    aceptarIa(id: number, equipoId: number) {
        return this.post<SeguimientoEquipo, Record<string, never>>(`/${id}/equipos/${equipoId}/ia/aceptar`, {});
    }

    descartarIa(id: number, equipoId: number) {
        return this.post<SeguimientoEquipo, Record<string, never>>(`/${id}/equipos/${equipoId}/ia/descartar`, {});
    }

    tabla(id: number) {
        return this.get<TablaCalificaciones>(`/${id}/calificaciones`);
    }

    publicarCalificaciones(id: number, forzar: boolean) {
        return this.post<TablaCalificaciones, { forzar: boolean }>(`/${id}/calificaciones/publicar`, { forzar });
    }

    ocultarCalificaciones(id: number) {
        return this.post<TablaCalificaciones, Record<string, never>>(`/${id}/calificaciones/ocultar`, {});
    }

    descargarEntrega(id: number, equipoId: number, nombre: string) {
        return descargarArchivo(`/evaluaciones-grupales/${id}/equipos/${equipoId}/entrega/archivo`, nombre);
    }
}

/**
 * El archivo exige el token de sesión, por eso no se puede usar un enlace
 * directo: se descarga con la sesión y se entrega al navegador como archivo.
 */
export async function descargarArchivo(ruta: string, nombre: string): Promise<void> {
    const respuesta = await apiClient.get<Blob>(ruta, { responseType: 'blob', timeout: 60000 });
    const url = URL.createObjectURL(respuesta.data);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);
}

export const evaluacionesGrupalesService = new EvaluacionesGrupalesService();
