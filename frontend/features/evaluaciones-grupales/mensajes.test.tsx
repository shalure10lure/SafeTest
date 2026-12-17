import { describe, expect, it } from 'vitest';

import { descripcionCalificacion, descripcionEntregaFinal, partesEvaluacion } from './mensajes';
import type { EspacioTrabajo } from './types';

const espacio = (modalidad: string, ponderacion: number, preguntas: { modo_respuesta: string }[] = [], valoracion = false) =>
    ({ evaluacion: { modalidad, ponderacion_grupal: ponderacion }, preguntas, valoraciones: { habilitada: valoracion } }) as unknown as EspacioTrabajo;

describe('mensajes según modalidad y configuración', () => {
    it('proyecto en casa con calificación grupal no menciona partes individuales', () => {
        const partes = partesEvaluacion(espacio('documento', 100, [], true));
        expect(partes.entregaIndividual).toBe(false);
        expect(descripcionEntregaFinal(partes)).not.toMatch(/individual|valoraci/i);
        expect(descripcionCalificacion('documento', 100)).toMatch(/misma calificación/);
    });

    it('menciona solo lo que existe', () => {
        expect(descripcionEntregaFinal(partesEvaluacion(espacio('mixta', 60, [{ modo_respuesta: 'individual' }], false)))).toMatch(/respuestas individuales/);
        expect(descripcionEntregaFinal(partesEvaluacion(espacio('mixta', 60, [{ modo_respuesta: 'individual' }], false)))).not.toMatch(/valoraci/);
        expect(descripcionEntregaFinal(partesEvaluacion(espacio('mixta', 60, [{ modo_respuesta: 'equipo' }], true)))).toMatch(/valoración del equipo/);
        expect(descripcionEntregaFinal(partesEvaluacion(espacio('mixta', 60, [{ modo_respuesta: 'equipo' }], true)))).not.toMatch(/respuestas individuales/);
        expect(descripcionEntregaFinal(partesEvaluacion(espacio('preguntas', 100, [{ modo_respuesta: 'equipo' }], false)))).not.toMatch(/aparte/);
    });

    it('explica la ponderación real', () => {
        expect(descripcionCalificacion('mixta', 60)).toBe('Tu nota final será 60% la nota del equipo y 40% tu nota individual.');
        expect(descripcionCalificacion('mixta', 100)).toMatch(/misma calificación/);
    });
});
