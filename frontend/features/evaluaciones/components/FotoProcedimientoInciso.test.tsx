import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AxiosError } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    listar: vi.fn(),
    subir: vi.fn(),
    eliminar: vi.fn(),
    obtener: vi.fn(),
}));

vi.mock('../services/fotos-procedimiento.service', () => ({
    fotosProcedimientoService: {
        listar: mocks.listar,
        subir: mocks.subir,
        eliminar: mocks.eliminar,
        obtener: mocks.obtener,
    },
}));

vi.mock('@/features/preguntas/components/ImagenRecurso', () => ({
    default: ({ nombre }: { nombre: string }) => <div>{nombre}</div>,
}));

// La cámara real necesita getUserMedia; aquí se simula una captura.
const archivoCapturado = new File(['x'], 'captura.jpg', { type: 'image/jpeg' });
vi.mock('./CapturaCamara', () => ({
    default: ({ onCapturar }: { onCapturar: (archivo: File) => void }) => (
        <button type="button" onClick={() => onCapturar(archivoCapturado)}>
            Simular captura
        </button>
    ),
}));

import FotoProcedimientoInciso from './FotoProcedimientoInciso';

const foto = (id: string) => ({
    imagen_id: id,
    mime_type: 'image/jpeg',
    bytes: 1000,
    creada_en: '2026-12-03T10:00:00Z',
});

function montar() {
    return render(<FotoProcedimientoInciso examenId={7} preguntaId={31} letra="a" />);
}

afterEach(cleanup);

describe('FotoProcedimientoInciso', () => {
    beforeEach(() => {
        mocks.listar.mockReset().mockResolvedValue([]);
        mocks.subir.mockReset();
        mocks.eliminar.mockReset().mockResolvedValue(undefined);
    });

    it('muestra el contador y permite adjuntar una foto', async () => {
        mocks.subir.mockResolvedValue(foto('f1'));
        montar();

        await screen.findByText(/0\/3/);
        fireEvent.click(screen.getByRole('button', { name: 'Tomar foto' }));
        fireEvent.click(screen.getByRole('button', { name: 'Simular captura' }));

        await screen.findByText('Foto 1 de tu procedimiento');
        expect(mocks.subir).toHaveBeenCalledWith(7, 31, 'a', archivoCapturado);
        expect(screen.getByText(/1\/3/)).toBeTruthy();
    });

    it('bloquea el botón al llegar a 3 fotos', async () => {
        mocks.listar.mockResolvedValue([foto('1'), foto('2'), foto('3')]);
        montar();

        const boton = await screen.findByRole('button', { name: 'Límite alcanzado' });
        expect((boton as HTMLButtonElement).disabled).toBe(true);
    });

    it('muestra el mensaje del servidor si la subida falla', async () => {
        mocks.subir.mockRejectedValue(
            new AxiosError('Request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
                status: 400,
                statusText: 'Bad Request',
                headers: {},
                config: {} as never,
                data: { message: 'La imagen supera el tamaño máximo de 5 MiB' },
            }),
        );
        montar();
        await screen.findByText(/0\/3/);

        fireEvent.click(screen.getByRole('button', { name: 'Tomar foto' }));
        fireEvent.click(screen.getByRole('button', { name: 'Simular captura' }));

        await screen.findByRole('alert');
        expect(screen.getByRole('alert').textContent).toContain('5 MiB');
    });

    it('no ofrece elegir archivos de la galería', async () => {
        montar();
        await screen.findByText(/0\/3/);
        expect(document.querySelector('input[type=file]')).toBeNull();
    });

    it('quita una foto', async () => {
        mocks.listar.mockResolvedValue([foto('1')]);
        montar();

        fireEvent.click(await screen.findByRole('button', { name: /Quitar/ }));

        await waitFor(() => expect(mocks.eliminar).toHaveBeenCalledWith(7, 31, '1'));
        await waitFor(() => expect(screen.queryByText('Foto 1 de tu procedimiento')).toBeNull());
    });
});
