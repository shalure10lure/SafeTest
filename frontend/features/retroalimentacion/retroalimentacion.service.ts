import axios from 'axios';

import apiClient from '@/lib/axios/client';
import type { RetroalimentacionEstudiante } from './retroalimentacion.types';

export const retroalimentacionService = {
    async obtener(examenId: number): Promise<RetroalimentacionEstudiante> {
        const { data } = await apiClient.get<RetroalimentacionEstudiante>(
            `/estudiante/retroalimentacion/${examenId}`,
        );
        return data;
    },
};

export function mensajeErrorRetroalimentacion(fallo: unknown): string {
    if (axios.isAxiosError(fallo)) {
        const respuesta = fallo.response?.data as
            | { message?: string | string[] }
            | undefined;

        if (typeof respuesta?.message === 'string') return respuesta.message;
        if (Array.isArray(respuesta?.message)) {
            return respuesta.message.join('. ');
        }
        if (fallo.response?.status === 401) {
            return 'Tu sesión expiró; inicia sesión nuevamente.';
        }
        if (fallo.response?.status === 403) {
            return 'La retroalimentación todavía no está disponible: falta que se publiquen las calificaciones.';
        }
        if (fallo.response?.status === 404) {
            return 'No se encontró el resultado solicitado.';
        }
        if (!fallo.response) return 'No se pudo conectar con SafeTest.';
    }

    return fallo instanceof Error
        ? fallo.message
        : 'Ocurrió un error inesperado.';
}
