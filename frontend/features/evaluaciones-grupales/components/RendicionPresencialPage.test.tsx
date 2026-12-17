import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import RendicionPresencialPage from '../../../app/(estudiante)/estudiante/evaluaciones-grupales/[id]/presencial/page';

vi.mock('next/navigation', () => ({
    useParams: () => ({ id: '9' }),
}));

vi.mock('@/features/evaluaciones-grupales/components/RendicionPresencialView', () => ({
    default: () => <div>Contenido del examen presencial</div>,
}));

afterEach(cleanup);

describe('RendicionPresencialPage', () => {
    it('mantiene oculta la rendición presencial al navegar directamente a su URL', () => {
        render(<RendicionPresencialPage />);

        expect(screen.getByText('Esta evaluación no está disponible')).toBeTruthy();
        expect(screen.queryByText('Contenido del examen presencial')).toBeNull();
        expect(screen.getByRole('link', { name: 'Volver a mis evaluaciones grupales' })).toBeTruthy();
    });
});
