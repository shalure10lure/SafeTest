import { describe, expect, it } from 'vitest';

import { construirDto } from './validacion';
import type { DatosFormularioPregunta } from './validacion';

function datosFormulario(
    sobrescribir: Partial<DatosFormularioPregunta> = {},
): DatosFormularioPregunta {
    return {
        materiaId: '1',
        temaId: '1',
        temasDeMateria: [{ tema_id: 1 }],
        tipo: 'desarrollo',
        enunciado: 'Explica el teorema de Pitágoras.',
        opciones: [],
        respuestaBooleana: '',
        valorCorrecto: '',
        tolerancia: '0',
        solucionReferencia: 'a² + b² = c²',
        ...sobrescribir,
    };
}

describe('construirDto — el banco no define puntajes', () => {
    it('no envía puntaje_max: el backend lo resuelve con un valor técnico', () => {
        const dto = construirDto(datosFormulario());

        expect(dto).not.toHaveProperty('puntaje_max');
        expect(dto).not.toHaveProperty('puntos');
    });
});
