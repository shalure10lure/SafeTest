import { BaseService } from '@/services/api/base.service';

/** Foto del procedimiento que el estudiante toma en un inciso. */
export interface FotoProcedimiento {
    imagen_id: string;
    mime_type: string;
    bytes: number;
    /** ISO 8601. */
    creada_en: string;
}

/**
 * Fotos del procedimiento. Vive en su propio archivo (y no dentro de
 * `evaluaciones.service.ts`) para no mezclarse con el resto del servicio de
 * evaluaciones.
 */
class FotosProcedimientoService extends BaseService {
    constructor() {
        super('/examenes');
    }

    // ------------------------------------------------------------ estudiante

    listar(examenId: number, preguntaId: number, letra: string) {
        return this.get<FotoProcedimiento[]>(
            `/${examenId}/estudiante/rendicion/preguntas/${preguntaId}/incisos/${encodeURIComponent(letra)}/fotos`,
        );
    }

    subir(examenId: number, preguntaId: number, letra: string, archivo: File) {
        const formulario = new FormData();
        formulario.append('archivo', archivo);

        return this.post<FotoProcedimiento, FormData>(
            `/${examenId}/estudiante/rendicion/preguntas/${preguntaId}/incisos/${encodeURIComponent(letra)}/fotos`,
            formulario,
            {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 60_000,
            },
        );
    }

    obtener(examenId: number, preguntaId: number, imagenId: string) {
        return this.get<Blob>(
            `/${examenId}/estudiante/rendicion/preguntas/${preguntaId}/fotos/${imagenId}/archivo`,
            { responseType: 'blob' },
        );
    }

    eliminar(examenId: number, preguntaId: number, imagenId: string) {
        return this.delete<void>(
            `/${examenId}/estudiante/rendicion/preguntas/${preguntaId}/fotos/${imagenId}`,
        );
    }

    // --------------------------------------------------------------- docente

    listarDelEstudiante(examenId: number, estudianteId: number, preguntaId: number, letra: string) {
        return this.get<FotoProcedimiento[]>(
            `/${examenId}/calificaciones/estudiantes/${estudianteId}/preguntas/${preguntaId}/incisos/${encodeURIComponent(letra)}/fotos`,
        );
    }

    obtenerDelEstudiante(examenId: number, estudianteId: number, preguntaId: number, imagenId: string) {
        return this.get<Blob>(
            `/${examenId}/calificaciones/estudiantes/${estudianteId}/preguntas/${preguntaId}/fotos/${imagenId}/archivo`,
            { responseType: 'blob' },
        );
    }
}

export const fotosProcedimientoService = new FotosProcedimientoService();
