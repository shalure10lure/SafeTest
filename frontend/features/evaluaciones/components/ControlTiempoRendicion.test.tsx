import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { pausarSeguridad, reiniciarPausaSeguridad } from '@/lib/pausa-seguridad';

import ControlTiempoRendicion from './ControlTiempoRendicion';

// Estado de una rendición en curso, con el modo estricto activado
// (el primer cambio de pestaña o pérdida de foco bloquea la evaluación).
const estadoEnCurso = {
    estado: 'en_curso',
    puede_responder: true,
    vencida: false,
    fecha_inicio: '2026-12-10T10:00:00.000Z',
    fecha_limite: '2026-12-10T11:00:00.000Z',
    tiempo_servidor: '2026-12-10T10:05:00.000Z',
    bloquear_primer_cambio_pestana: true,
    bloqueada_seguridad: false,
};

vi.mock('../hooks/useTiempoRendicion', () => ({
    useTiempoRendicion: () => ({
        estado: estadoEnCurso,
        cargando: false,
        error: '',
        segundosRestantes: 3300,
        bloqueada: false,
        reintentar: vi.fn(),
    }),
}));

const registrarEventoSeguridad = vi.fn();
vi.mock('../services/evaluaciones.service', () => ({
    evaluacionesService: {
        registrarEventoSeguridad: (...args: unknown[]) => registrarEventoSeguridad(...args),
    },
}));

function perderFoco() {
    act(() => {
        window.dispatchEvent(new Event('blur'));
    });
}

describe('ControlTiempoRendicion — eventos de seguridad', () => {
    beforeEach(() => {
        reiniciarPausaSeguridad();
        registrarEventoSeguridad.mockReset();
        registrarEventoSeguridad.mockResolvedValue({ bloqueada_seguridad: false });
    });
    afterEach(() => {
        reiniciarPausaSeguridad();
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    });

    it('registra la pérdida de foco normal de la ventana', () => {
        render(<ControlTiempoRendicion examenId={5}><p>Pregunta</p></ControlTiempoRendicion>);

        perderFoco();

        expect(registrarEventoSeguridad).toHaveBeenCalledWith(5, 'ventana_sin_foco');
    });

    it('NO bloquea al estudiante cuando la pérdida de foco la causa el aviso de permiso de la cámara', () => {
        render(<ControlTiempoRendicion examenId={5}><p>Pregunta</p></ControlTiempoRendicion>);

        // La cámara pide la pausa justo antes de mostrar el aviso del navegador.
        pausarSeguridad();
        perderFoco();

        expect(registrarEventoSeguridad).not.toHaveBeenCalled();
    });

    it('vuelve a registrar la pérdida de foco cuando termina la pausa', () => {
        render(<ControlTiempoRendicion examenId={5}><p>Pregunta</p></ControlTiempoRendicion>);

        pausarSeguridad();
        reiniciarPausaSeguridad();
        perderFoco();

        expect(registrarEventoSeguridad).toHaveBeenCalledWith(5, 'ventana_sin_foco');
    });

    it('sigue registrando el cambio de pestaña aunque haya una pausa de cámara', () => {
        render(<ControlTiempoRendicion examenId={5}><p>Pregunta</p></ControlTiempoRendicion>);

        pausarSeguridad();
        Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'));
        });

        expect(registrarEventoSeguridad).toHaveBeenCalledWith(5, 'pestana_oculta');
    });
});
