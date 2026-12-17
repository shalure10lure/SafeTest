import { BaseService } from '@/services/api/base.service';

import type {
    EspacioTrabajo,
    EstadoTarea,
    ItemListaEstudiante,
    RespuestaGuardada,
} from '../types';
import { descargarArchivo } from './evaluaciones-grupales.service';

class EstudianteGrupalService extends BaseService {
    constructor() {
        super('/estudiante/evaluaciones-grupales');
    }

    listar() {
        return this.get<ItemListaEstudiante[]>('');
    }

    obtener(id: number) {
        return this.get<EspacioTrabajo>(`/${id}`);
    }

    crearTarea(id: number, titulo: string, asignada_a_id: number | null, descripcion: string | null = null) {
        return this.post<EspacioTrabajo, { titulo: string; descripcion: string | null; asignada_a_id: number | null }>(
            `/${id}/tareas`,
            { titulo, descripcion, asignada_a_id },
        );
    }

    actualizarTarea(
        id: number,
        tareaId: number,
        cambios: { titulo?: string; descripcion?: string | null; estado?: EstadoTarea; asignada_a_id?: number | null },
    ) {
        return this.put<EspacioTrabajo, typeof cambios>(`/${id}/tareas/${tareaId}`, cambios);
    }

    eliminarTarea(id: number, tareaId: number) {
        return this.delete<EspacioTrabajo>(`/${id}/tareas/${tareaId}`);
    }

    guardarRespuesta(id: number, preguntaId: number, texto: string, version: number) {
        return this.put<RespuestaGuardada, { texto: string; version: number }>(
            `/${id}/preguntas/${preguntaId}/respuesta`,
            { texto, version },
        );
    }

    subirEntrega(id: number, archivo: File) {
        const formulario = new FormData();
        formulario.append('archivo', archivo);

        // Sin Content-Type fijo: el navegador agrega el boundary del multipart.
        return this.post<EspacioTrabajo, FormData>(`/${id}/entrega`, formulario, {
            headers: { 'Content-Type': undefined },
            timeout: 60000,
        });
    }

    entregarParteIndividual(id: number) {
        return this.post<EspacioTrabajo, Record<string, never>>(`/${id}/entregar-individual`, {});
    }

    descargarGuia(id: number, nombre: string) {
        return descargarArchivo(`/estudiante/evaluaciones-grupales/${id}/guia/archivo`, nombre);
    }

    entregarTrabajo(id: number) {
        return this.post<EspacioTrabajo, Record<string, never>>(`/${id}/entregar`, {});
    }

    guardarValoraciones(
        id: number,
        valoraciones: { evaluado_id: number; puntaje: number; comentario: string | null }[],
    ) {
        return this.put<EspacioTrabajo, { valoraciones: typeof valoraciones }>(
            `/${id}/valoraciones`,
            { valoraciones },
        );
    }

    descargarEntrega(id: number, equipoId: number, nombre: string) {
        return descargarArchivo(`/estudiante/evaluaciones-grupales/${id}/equipo/${equipoId}/entrega/archivo`, nombre);
    }
}

export const estudianteGrupalService = new EstudianteGrupalService();
