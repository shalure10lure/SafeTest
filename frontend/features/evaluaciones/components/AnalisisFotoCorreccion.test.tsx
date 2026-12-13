import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import AnalisisFotoCorreccion from './AnalisisFotoCorreccion';

afterEach(cleanup);

const base = {
    lectura: 'Deriva x(t) y evalúa en t = 3: v = 16 m/s.',
    coincidencia: 'coincide' as const,
    procedimiento: 'correcto' as const,
    comentario: 'Reemplazó bien el valor de t.',
};

describe('AnalisisFotoCorreccion', () => {
    it('muestra lo que se lee en la foto, la coincidencia y el procedimiento', () => {
        render(<AnalisisFotoCorreccion analisis={base} />);

        expect(screen.getByText(/v = 16 m\/s/)).toBeTruthy();
        expect(screen.getByText('Coincide con lo escrito')).toBeTruthy();
        expect(screen.getByText('Procedimiento correcto')).toBeTruthy();
        expect(screen.getByText('Reemplazó bien el valor de t.')).toBeTruthy();
    });

    it('avisa cuando la respuesta se tomó solo de la foto', () => {
        render(
            <AnalisisFotoCorreccion analisis={{ ...base, coincidencia: 'solo_foto' }} />,
        );

        expect(screen.getByText('No escribió respuesta: se tomó de la foto')).toBeTruthy();
    });

    it('marca cuando la foto y lo escrito no coinciden o el procedimiento falla', () => {
        render(
            <AnalisisFotoCorreccion
                analisis={{ ...base, coincidencia: 'no_coincide', procedimiento: 'incorrecto' }}
            />,
        );

        expect(screen.getByText('No coincide con lo escrito')).toBeTruthy();
        expect(screen.getByText('Procedimiento incorrecto')).toBeTruthy();
    });

    it('explica cuando la foto es ilegible', () => {
        render(
            <AnalisisFotoCorreccion
                analisis={{ ...base, coincidencia: 'ilegible', procedimiento: 'no_evaluable' }}
            />,
        );

        expect(screen.getByText('Foto ilegible: no se pudo verificar')).toBeTruthy();
        expect(screen.getByText('No se pudo evaluar')).toBeTruthy();
    });
    it('muestra el resultado final que la IA leyó en la foto', () => {
        render(<AnalisisFotoCorreccion analisis={{ ...base, resultado_foto: 1.5 }} />);

        expect(screen.getByText(/Resultado final leído en la foto/)).toBeTruthy();
        expect(screen.getByText('1.5')).toBeTruthy();
    });

    it('no muestra esa línea si la IA no leyó ningún número', () => {
        render(<AnalisisFotoCorreccion analisis={{ ...base, resultado_foto: null }} />);

        expect(screen.queryByText(/Resultado final leído en la foto/)).toBeNull();
    });
});



