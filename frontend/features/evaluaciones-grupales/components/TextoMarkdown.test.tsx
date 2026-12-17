import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import TextoMarkdown, { limpiarEscapes } from './TextoMarkdown';

afterEach(cleanup);

const RUBRICA = [
    '\\# Rúbrica de evaluación',
    '',
    '\\## Criterios',
    '',
    '\\| Criterio \\| Puntaje \\|',
    '\\| --- \\| --- \\|',
    '\\| Análisis \\| 20 \\|',
    '\\| **Diseño** \\| 30 \\|',
    '',
    '\\- Primer punto',
    '\\- Segundo punto con \\*\\*negrita\\*\\*',
    '',
    '1. Uno',
    '2. Dos',
].join('\n');

describe('TextoMarkdown', () => {
    it('muestra encabezados, listas, negritas y tablas sin escapes literales', () => {
        const { container } = render(<TextoMarkdown texto={RUBRICA} />);
        expect(screen.getByRole('heading', { name: 'Rúbrica de evaluación' })).toBeTruthy();
        expect(screen.getByRole('heading', { name: 'Criterios' })).toBeTruthy();
        expect(container.querySelectorAll('table')).toHaveLength(1);
        expect(container.querySelectorAll('thead th')).toHaveLength(2);
        expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
        expect(container.querySelectorAll('ul li')).toHaveLength(2);
        expect(container.querySelectorAll('ol li')).toHaveLength(2);
        expect(container.querySelectorAll('strong').length).toBeGreaterThanOrEqual(2);
        expect(container.textContent).not.toMatch(/\\[#*|-]/);
    });

    it('conserva saltos de línea y el texto plano', () => {
        const { container } = render(<TextoMarkdown texto={'Línea uno\nLínea dos\n\nOtro párrafo'} />);
        expect(container.querySelectorAll('p')).toHaveLength(2);
        expect(container.querySelectorAll('br')).toHaveLength(1);
        expect(container.textContent).toContain('Línea uno');
        expect(container.textContent).toContain('Otro párrafo');
    });

    it('evita dobles escapes y no interpreta HTML', () => {
        expect(limpiarEscapes('\\\\# Título')).toBe('# Título');
        const { container } = render(<TextoMarkdown texto={'<script>alert(1)</script> [x](javascript:alert(1))'} />);
        expect(container.querySelector('script')).toBeNull();
        expect(container.querySelector('a')).toBeNull();
        expect(container.textContent).toContain('<script>');
    });

    it('enlaza solo http(s) con rel seguro y no rompe palabras con guion bajo', () => {
        const { container } = render(<TextoMarkdown texto={'Ver [guía](https://ejemplo.com) y usar nombre_de_variable'} />);
        const enlace = container.querySelector('a');
        expect(enlace?.getAttribute('rel')).toBe('noopener noreferrer');
        expect(container.querySelector('em')).toBeNull();
    });

    it('no pinta nada si el texto está vacío', () => {
        const { container } = render(<TextoMarkdown texto="   " />);
        expect(container.innerHTML).toBe('');
    });
});
