import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import TextoConFormulas, { partirTexto } from './TextoConFormulas';

describe('partirTexto', () => {
    it('separa el texto de las fórmulas en línea y en bloque', () => {
        const partes = partirTexto('El límite es $\\frac{1}{2}$ porque $$x^2$$ crece.');

        expect(partes).toEqual([
            { tipo: 'texto', contenido: 'El límite es ' },
            { tipo: 'formula', contenido: '\\frac{1}{2}', enLinea: true },
            { tipo: 'texto', contenido: ' porque ' },
            { tipo: 'formula', contenido: 'x^2', enLinea: false },
            { tipo: 'texto', contenido: ' crece.' },
        ]);
    });

    it('acepta también \\( ... \\) y \\[ ... \\]', () => {
        const partes = partirTexto('Vale \\(a+b\\) y \\[c\\]');

        expect(partes.filter((p) => p.tipo === 'formula')).toHaveLength(2);
    });

    it('no confunde precios con fórmulas', () => {
        expect(partirTexto('Cuesta $5 y luego $10 más')).toEqual([
            { tipo: 'texto', contenido: 'Cuesta $5 y luego $10 más' },
        ]);
    });

    it('un texto sin fórmulas queda igual', () => {
        expect(partirTexto('Solo texto.')).toEqual([{ tipo: 'texto', contenido: 'Solo texto.' }]);
        expect(partirTexto('')).toEqual([]);
    });
});

describe('TextoConFormulas', () => {
    it('dibuja la fórmula con KaTeX y conserva el texto de alrededor', () => {
        const { container } = render(
            <TextoConFormulas texto="El resultado es $\frac{1}{2}$ al final." />,
        );

        expect(container.querySelector('.katex')).not.toBeNull();
        expect(container.textContent).toContain('El resultado es');
        expect(container.textContent).toContain('al final.');
    });

    it('no ejecuta HTML escrito dentro del texto', () => {
        const { container } = render(<TextoConFormulas texto="<img src=x onerror=alert(1)> $x$" />);

        expect(container.querySelector('img')).toBeNull();
    });
});
