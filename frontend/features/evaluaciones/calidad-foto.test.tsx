import { describe, expect, it } from 'vitest';

import { analizarCalidadFoto, mensajeCalidadFoto, UMBRALES_FOTO } from './calidad-foto';

// Construye una imagen sintética RGBA a partir de una función de gris por píxel.
function imagen(ancho: number, alto: number, gris: (x: number, y: number) => number) {
    const data = new Uint8ClampedArray(ancho * alto * 4);
    for (let y = 0; y < alto; y += 1) {
        for (let x = 0; x < ancho; x += 1) {
            const o = (y * ancho + x) * 4;
            const valor = gris(x, y);
            data[o] = valor;
            data[o + 1] = valor;
            data[o + 2] = valor;
            data[o + 3] = 255;
        }
    }
    return { data, width: ancho, height: alto };
}

describe('analizarCalidadFoto', () => {
    it('acepta una foto nítida con buena luz (rayas de alto contraste)', () => {
        const resultado = analizarCalidadFoto(
            imagen(80, 60, (x) => (Math.floor(x / 4) % 2 === 0 ? 40 : 215)),
        );

        expect(resultado.ok).toBe(true);
        expect(resultado.problemas).toEqual([]);
        expect(resultado.nitidez).toBeGreaterThan(UMBRALES_FOTO.nitidezMinima);
    });

    it('detecta una foto borrosa (degradado suave, sin bordes)', () => {
        const resultado = analizarCalidadFoto(imagen(80, 60, (x) => 90 + x));

        expect(resultado.problemas).toEqual(['borrosa']);
        expect(resultado.ok).toBe(false);
    });

    it('detecta una foto muy oscura', () => {
        const resultado = analizarCalidadFoto(
            imagen(80, 60, (x) => (Math.floor(x / 4) % 2 === 0 ? 5 : 45)),
        );

        expect(resultado.problemas).toContain('oscura');
    });

    it('detecta exceso de luz o reflejo', () => {
        const resultado = analizarCalidadFoto(imagen(80, 60, () => 252));

        expect(resultado.problemas).toContain('sobreexpuesta');
    });

    it('no bloquea cuando la imagen es demasiado pequeña para medir', () => {
        const resultado = analizarCalidadFoto({ data: new Uint8ClampedArray(8), width: 2, height: 1 });

        expect(resultado).toMatchObject({ ok: true, problemas: [] });
    });
});

describe('mensajeCalidadFoto', () => {
    it('explica el problema y cómo corregirlo', () => {
        const texto = mensajeCalidadFoto(['borrosa', 'oscura']);

        expect(texto).toContain('borrosa');
        expect(texto).toContain('muy oscura');
        expect(texto).toContain('docente');
    });
});
