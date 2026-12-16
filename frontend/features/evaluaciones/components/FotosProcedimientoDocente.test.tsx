import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const listar = vi.hoisted(() => vi.fn());

vi.mock('../services/fotos-procedimiento.service', () => ({
    fotosProcedimientoService: {
        listarDelEstudiante: listar,
        obtenerDelEstudiante: vi.fn(),
    },
}));

vi.mock('@/features/preguntas/components/ImagenRecurso', () => ({
    default: ({ nombre }: { nombre: string }) => <div>{nombre}</div>,
}));

import FotosProcedimientoDocente from './FotosProcedimientoDocente';

afterEach(cleanup);

describe('FotosProcedimientoDocente', () => {
    beforeEach(() => listar.mockReset());

    it('no muestra nada si el estudiante no adjuntó fotos', async () => {
        listar.mockResolvedValue([]);
        const { container } = render(
            <FotosProcedimientoDocente examenId={7} estudianteId={8} preguntaId={31} letra="a" />,
        );

        await Promise.resolve();
        expect(container.textContent).toBe('');
    });

    it('muestra las fotos del estudiante junto a la respuesta', async () => {
        listar.mockResolvedValue([
            { imagen_id: 'a', mime_type: 'image/jpeg', bytes: 1, creada_en: '2026-12-03' },
            { imagen_id: 'b', mime_type: 'image/png', bytes: 1, creada_en: '2026-12-03' },
        ]);
        render(<FotosProcedimientoDocente examenId={7} estudianteId={8} preguntaId={31} letra="a" />);

        await screen.findByText('Foto del procedimiento (2)');
        expect(listar).toHaveBeenCalledWith(7, 8, 31, 'a');
    });
});
