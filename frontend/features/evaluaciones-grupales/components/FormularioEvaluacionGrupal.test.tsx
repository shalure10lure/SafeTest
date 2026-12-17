import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { DatosEvaluacionGrupal } from '../types';
import FormularioEvaluacionGrupal from './FormularioEvaluacionGrupal';

const inicial: DatosEvaluacionGrupal = {
    titulo: 'Evaluación de prueba',
    descripcion: null,
    instrucciones: null,
    rubrica: null,
    modalidad: 'preguntas',
    modo_respuesta: 'colaborativa',
    integrantes_por_equipo: 3,
    ver_otros_equipos: false,
    evaluacion_pares: true,
    ponderacion_grupal: 70,
    disponible_desde: null,
    disponible_hasta: null,
};

afterEach(cleanup);

describe('FormularioEvaluacionGrupal', () => {
    it('incluye la rúbrica en modalidad preguntas y marca su edición para volver a guardar', () => {
        const onGuardar = vi.fn();
        const onContenidoIaEdicion = vi.fn();
        render(
            <FormularioEvaluacionGrupal
                inicial={{ ...inicial, rubrica: 'Criterios iniciales' }}
                secciones={['actividad']}
                textoBoton="Guardar instrucciones y rúbrica"
                ocupado={false}
                onGuardar={onGuardar}
                onContenidoIaEdicion={onContenidoIaEdicion}
            />,
        );

        const rubrica = screen.getByRole('textbox', { name: /Rúbrica o criterios de evaluación/ });
        fireEvent.change(rubrica, { target: { value: 'Criterios actualizados' } });

        expect(onContenidoIaEdicion).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('button', { name: 'Guardar instrucciones y rúbrica' })).toBeTruthy();
    });

    it('exige instrucciones generales con contenido antes de guardar un examen grupal', () => {
        const onGuardar = vi.fn();
        render(
            <FormularioEvaluacionGrupal
                inicial={inicial}
                secciones={['actividad']}
                textoBoton="Guardar cambios"
                ocupado={false}
                onGuardar={onGuardar}
            />,
        );

        fireEvent.change(screen.getByRole('textbox', { name: /Instrucciones generales/ }), {
            target: { value: '   ' },
        });
        fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        expect(screen.getByText('Escribe las instrucciones generales obligatorias del examen grupal.')).toBeTruthy();
        expect(onGuardar).not.toHaveBeenCalled();
    });

    it('normaliza la calificación del proyecto de documento a grupal y no muestra controles individuales', () => {
        const onGuardar = vi.fn();
        render(
            <FormularioEvaluacionGrupal
                inicial={{ ...inicial, modalidad: 'documento' }}
                secciones={['configuracion']}
                textoBoton="Guardar cambios"
                ocupado={false}
                onGuardar={onGuardar}
            />,
        );

        expect(screen.getByText('Calificación exclusivamente grupal')).toBeTruthy();
        expect(screen.queryByText('Pedir autoevaluación y valoración entre compañeros')).toBeNull();
        expect(screen.queryByRole('slider')).toBeNull();

        fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));

        expect(onGuardar).toHaveBeenCalledWith(
            expect.objectContaining({ evaluacion_pares: false, ponderacion_grupal: 100 }),
            null,
        );
    });
});
