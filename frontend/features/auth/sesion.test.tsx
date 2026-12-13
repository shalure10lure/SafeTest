import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import apiClient from '@/lib/axios/client';
import { traducirCuerpoDeError, traducirMensajeHttp } from '@/lib/mensajes-http';
import { EVENTO_SESION_EXPIRADA, reiniciarAvisoSesion } from '@/lib/sesion';

function respuesta(config: InternalAxiosRequestConfig, status: number, data: unknown) {
    return { data, status, statusText: String(status), headers: {}, config };
}

/** Adaptador falso: decide la respuesta según la ruta pedida. */
function simular(manejador: (config: InternalAxiosRequestConfig) => { status: number; data: unknown }) {
    const llamadas: InternalAxiosRequestConfig[] = [];
    const adaptador: AxiosAdapter = async (config) => {
        llamadas.push(config);
        const { status, data } = manejador(config);
        const res = respuesta(config, status, data);
        if (status >= 200 && status < 300) return res;
        throw new AxiosError('fallo', String(status), config, null, res);
    };
    apiClient.defaults.adapter = adaptador;
    return llamadas;
}

describe('traducción de mensajes del servidor', () => {
    it('traduce los mensajes genéricos de NestJS al español', () => {
        expect(traducirMensajeHttp('Unauthorized')).toContain('sesión');
        expect(traducirMensajeHttp('Forbidden resource')).toContain('permiso');
        expect(traducirMensajeHttp('Internal server error.')).toContain('servidor');
        expect(traducirMensajeHttp('Too Many Requests')).toContain('muchas solicitudes');
    });

    it('no toca los mensajes propios del backend', () => {
        expect(traducirMensajeHttp('La evaluación ya fue publicada')).toBe(
            'La evaluación ya fue publicada',
        );
    });

    it('traduce el cuerpo de error, ya sea texto o lista', () => {
        const uno = { message: 'Unauthorized' };
        const varios = { message: ['Forbidden', 'Dato inválido'] };
        traducirCuerpoDeError(uno);
        traducirCuerpoDeError(varios);

        expect(uno.message).not.toBe('Unauthorized');
        expect(varios.message[0]).toContain('permiso');
        expect(varios.message[1]).toBe('Dato inválido');
    });
});

describe('cliente HTTP: renovación de la sesión', () => {
    const adaptadorOriginal = apiClient.defaults.adapter;

    beforeEach(() => {
        sessionStorage.clear();
        reiniciarAvisoSesion();
    });
    afterEach(() => {
        apiClient.defaults.adapter = adaptadorOriginal;
        sessionStorage.clear();
    });

    it('renueva el token y repite la solicitud sin que la persona lo note', async () => {
        sessionStorage.setItem('accessToken', 'viejo');
        let intentos = 0;
        const llamadas = simular((config) => {
            if (config.url === '/auth/refresh') return { status: 200, data: { accessToken: 'nuevo' } };
            intentos += 1;
            return intentos === 1
                ? { status: 401, data: { message: 'Unauthorized' } }
                : { status: 200, data: { ok: true } };
        });

        const resultado = await apiClient.get('/examenes');

        expect(resultado.data).toEqual({ ok: true });
        expect(sessionStorage.getItem('accessToken')).toBe('nuevo');
        expect(llamadas.map((l) => l.url)).toEqual(['/examenes', '/auth/refresh', '/examenes']);
        expect(llamadas[2].headers.Authorization).toBe('Bearer nuevo');
    });

    it('si no se puede renovar, avisa que la sesión expiró y deja el mensaje en español', async () => {
        sessionStorage.setItem('accessToken', 'viejo');
        const aviso = vi.fn();
        window.addEventListener(EVENTO_SESION_EXPIRADA, aviso);
        simular(() => ({ status: 401, data: { message: 'Unauthorized' } }));

        const error = await apiClient.get('/examenes').catch((e: AxiosError<{ message: string }>) => e);

        window.removeEventListener(EVENTO_SESION_EXPIRADA, aviso);
        expect(aviso).toHaveBeenCalledTimes(1);
        expect(sessionStorage.getItem('accessToken')).toBeNull();
        expect((error as AxiosError<{ message: string }>).response?.data.message).toContain('sesión');
    });

    it('varias solicitudes que fallan a la vez renuevan una sola vez', async () => {
        sessionStorage.setItem('accessToken', 'viejo');
        const vistas = new Set<string>();
        const llamadas = simular((config) => {
            if (config.url === '/auth/refresh') return { status: 200, data: { accessToken: 'nuevo' } };
            const clave = String(config.url);
            if (!vistas.has(clave)) {
                vistas.add(clave);
                return { status: 401, data: { message: 'Unauthorized' } };
            }
            return { status: 200, data: {} };
        });

        await Promise.all([apiClient.get('/a'), apiClient.get('/b'), apiClient.get('/c')]);

        expect(llamadas.filter((l) => l.url === '/auth/refresh')).toHaveLength(1);
    });

    it('un 401 del login (credenciales incorrectas) no intenta renovar ni avisa de sesión', async () => {
        sessionStorage.setItem('accessToken', 'viejo');
        const aviso = vi.fn();
        window.addEventListener(EVENTO_SESION_EXPIRADA, aviso);
        const llamadas = simular(() => ({ status: 401, data: { message: 'Credenciales incorrectas' } }));

        await apiClient.post('/auth/login', {}).catch(() => undefined);

        window.removeEventListener(EVENTO_SESION_EXPIRADA, aviso);
        expect(llamadas).toHaveLength(1);
        expect(aviso).not.toHaveBeenCalled();
    });

    it('sin sesión iniciada no intenta renovar', async () => {
        const llamadas = simular(() => ({ status: 401, data: { message: 'Unauthorized' } }));

        await apiClient.get('/examenes').catch(() => undefined);

        expect(llamadas).toHaveLength(1);
    });
});
