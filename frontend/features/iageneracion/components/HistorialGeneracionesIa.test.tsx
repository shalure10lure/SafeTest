import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { iageneracionService } from '../services/iageneracion.service';
import type { ResumenGeneracionIa } from '../types';

import HistorialGeneracionesIa from './HistorialGeneracionesIa';

vi.mock('next/link', () => ({
    default: ({ href, children, ...resto }: { href: string; children: React.ReactNode }) => (
        <a href={href} {...resto}>{children}</a>
    ),
}));

vi.mock('../services/iageneracion.service', () => ({
    iageneracionService: { listar: vi.fn() },
}));

const generacion = (id: number, sobre: Partial<ResumenGeneracionIa> = {}): ResumenGeneracionIa => ({
    generacion_id: id,
    estado: 'completada',
    tipo_respuesta: 'numerica',
    dificultad: 'media',
    cantidad: 5,
    cantidad_generada: 5,
    materia: 'Cálculo I',
    tema: 'Límites',
    error_mensaje: null,
    fecha: '2026-12-10T16:15:00.000Z',
    propuestas_pendientes: 1,
    propuestas_aceptadas: 2,
    propuestas_descartadas: 1,
    propuestas_insertadas: 3,
    ...sobre,
});

describe('HistorialGeneracionesIa', () => {
    // El DOM de una prueba no debe pasar a la siguiente.
    afterEach(() => cleanup());

    beforeEach(() => {
        vi.mocked(iageneracionService.listar).mockReset();
    });

    it('muestra el resumen total y los contadores de cada generación', async () => {
        vi.mocked(iageneracionService.listar).mockResolvedValue([
            generacion(1),
            generacion(2, { materia: 'Redes II', tema: 'VPN', propuestas_pendientes: 0, propuestas_insertadas: 5 }),
        ]);

        render(<HistorialGeneracionesIa />);

        expect(await screen.findByText('Preguntas generadas')).toBeTruthy();
        expect(screen.getByText('10')).toBeTruthy(); // 5 + 5 generadas
        expect(screen.getByText('8')).toBeTruthy(); // 3 + 5 en el banco
        expect(screen.getAllByText('en el banco')).toHaveLength(2);
        expect(screen.getByRole('link', { name: 'Revisar' }).getAttribute('href')).toBe(
            '/docente/preguntas/generar-ia/1',
        );
        expect(screen.getByRole('link', { name: 'Ver' }).getAttribute('href')).toBe(
            '/docente/preguntas/generar-ia/2',
        );
    });

    it('filtra por estado y muestra el motivo de un error', async () => {
        vi.mocked(iageneracionService.listar).mockResolvedValue([
            generacion(1),
            generacion(2, { estado: 'error', error_mensaje: 'El proveedor no respondió.' }),
        ]);

        render(<HistorialGeneracionesIa />);
        fireEvent.click(await screen.findByRole('button', { name: 'Con error' }));

        expect(screen.getByText('El proveedor no respondió.')).toBeTruthy();
        expect(screen.queryByRole('link', { name: 'Revisar' })).toBeNull();
    });

    it('busca por materia o tema', async () => {
        vi.mocked(iageneracionService.listar).mockResolvedValue([
            generacion(1),
            generacion(2, { materia: 'Redes II', tema: 'VPN sitio a sitio' }),
        ]);

        render(<HistorialGeneracionesIa />);
        fireEvent.change(await screen.findByLabelText('Buscar en el historial'), { target: { value: 'vpn' } });

        expect(screen.getByText(/Redes II · VPN sitio a sitio/)).toBeTruthy();
        expect(screen.queryByText(/Cálculo I/)).toBeNull();
    });

    it('pagina de 10 en 10 sin perder generaciones', async () => {
        vi.mocked(iageneracionService.listar).mockResolvedValue(
            Array.from({ length: 12 }, (_, i) => generacion(i + 1)),
        );

        render(<HistorialGeneracionesIa />);

        expect(await screen.findByText(/Página 1 de 2 · 12 generaciones/)).toBeTruthy();
        expect(screen.getAllByRole('listitem')).toHaveLength(10);

        fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

        expect(screen.getByText(/Página 2 de 2/)).toBeTruthy();
        expect(screen.getAllByRole('listitem')).toHaveLength(2);
    });

    it('avisa cuando todavía no hay generaciones o cuando falla la carga', async () => {
        vi.mocked(iageneracionService.listar).mockResolvedValueOnce([]);
        const vacio = render(<HistorialGeneracionesIa />);
        expect(await screen.findByText('Todavía no has generado preguntas con IA.')).toBeTruthy();
        vacio.unmount();

        vi.mocked(iageneracionService.listar).mockRejectedValueOnce(new Error('falló'));
        render(<HistorialGeneracionesIa />);
        await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy());
    });
});
