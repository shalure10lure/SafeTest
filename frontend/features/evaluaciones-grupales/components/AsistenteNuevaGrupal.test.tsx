import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import AsistenteNuevaGrupal from './AsistenteNuevaGrupal';

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    crear: vi.fn(),
}));

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: mocks.push }),
}));

vi.mock('../services/evaluaciones-grupales.service', () => ({
    evaluacionesGrupalesService: { crear: mocks.crear },
}));

vi.mock('../useAccion', () => ({
    useAccion: () => ({
        ocupado: false,
        ejecutar: async (accion: () => Promise<unknown>) => accion(),
    }),
}));

vi.mock('./FormularioEvaluacionGrupal', () => ({
    default: ({ tipoElegido }: { tipoElegido: { modalidad: string } }) => (
        <div>Formulario de proyecto: {tipoElegido.modalidad}</div>
    ),
}));

afterEach(cleanup);

describe('AsistenteNuevaGrupal', () => {
    it('oculta el examen solo de preguntas y conserva las dos opciones de proyecto', () => {
        render(<AsistenteNuevaGrupal />);

        expect(screen.queryByText('Examen grupal (solo preguntas)')).toBeNull();
        expect(screen.getByText('Proyecto para hacer en casa')).toBeTruthy();
        expect(screen.getByText('Proyecto con preguntas')).toBeTruthy();
    });

    it('permite continuar creando un proyecto con preguntas', () => {
        render(<AsistenteNuevaGrupal />);

        fireEvent.click(screen.getByRole('button', { name: /Proyecto con preguntas/ }));

        expect(screen.getByText('Formulario de proyecto: mixta')).toBeTruthy();
    });
});
