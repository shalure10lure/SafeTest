import axios, { type InternalAxiosRequestConfig } from 'axios';

import { esRutaDeAuth, traducirCuerpoDeError } from '../mensajes-http';
import { avisarSesionExpirada } from '../sesion';

const apiClient = axios.create({
  baseURL:
    process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001',

  timeout: 10000,

  withCredentials: true,

  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = sessionStorage.getItem('accessToken');

    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

type ConfigReintentable = InternalAxiosRequestConfig & { _reintentado?: boolean };

// Varias solicitudes pueden fallar con 401 a la vez: se renueva una sola vez.
let renovacionEnCurso: Promise<string> | null = null;

function renovarToken(): Promise<string> {
  if (!renovacionEnCurso) {
    renovacionEnCurso = apiClient
      .post<{ accessToken: string }>('/auth/refresh', {}, { withCredentials: true })
      .then((respuesta) => {
        sessionStorage.setItem('accessToken', respuesta.data.accessToken);
        return respuesta.data.accessToken;
      })
      .finally(() => {
        renovacionEnCurso = null;
      });
  }
  return renovacionEnCurso;
}

apiClient.interceptors.response.use(
  (respuesta) => respuesta,
  async (error: unknown) => {
    if (!axios.isAxiosError(error)) throw error;

    const config = error.config as ConfigReintentable | undefined;
    const estado = error.response?.status;

    // Un 401 fuera de /auth casi siempre es un token vencido: se renueva y se
    // repite la solicitud sin que la persona note nada.
    if (
      estado === 401 &&
      config &&
      !config._reintentado &&
      !esRutaDeAuth(config.url) &&
      typeof window !== 'undefined' &&
      sessionStorage.getItem('accessToken')
    ) {
      config._reintentado = true;

      try {
        const token = await renovarToken();
        config.headers.Authorization = `Bearer ${token}`;
        return await apiClient(config);
      } catch {
        // No se pudo renovar: la sesión terminó de verdad.
        sessionStorage.removeItem('accessToken');
        avisarSesionExpirada();
      }
    }

    // Un solo idioma en pantalla: los mensajes genéricos en inglés se traducen.
    traducirCuerpoDeError(error.response?.data);
    throw error;
  },
);

export default apiClient;