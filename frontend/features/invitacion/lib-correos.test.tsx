import { describe, expect, it } from 'vitest';

import { analizarCorreos } from './lib-correos';

describe('analizarCorreos', () => {
    it('separa por saltos de línea, comas, punto y coma y espacios', () => {
        const r = analizarCorreos('a@x.com\nb@x.com, c@x.com;d@x.com e@x.com');
        expect(r.validos).toEqual(['a@x.com', 'b@x.com', 'c@x.com', 'd@x.com', 'e@x.com']);
    });

    it('normaliza a minúsculas y cuenta repetidos', () => {
        const r = analizarCorreos('A@x.com\na@x.com\nB@x.com');
        expect(r.validos).toEqual(['a@x.com', 'b@x.com']);
        expect(r.repetidos).toBe(1);
    });

    it('marca lo que no es correo y ignora el encabezado de una columna de Excel', () => {
        const r = analizarCorreos('correo\nok@x.com\nno-es-correo');
        expect(r.validos).toEqual(['ok@x.com']);
        expect(r.invalidos).toEqual(['no-es-correo']);
    });
});
