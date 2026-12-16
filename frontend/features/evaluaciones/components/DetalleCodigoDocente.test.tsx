import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { IncisoCalificacion } from '../calificaciones.types';
import DetalleCodigoDocente from './DetalleCodigoDocente';

afterEach(cleanup);
const inciso: IncisoCalificacion = {
  letra: 'a', enunciado_inciso: '', tipo_respuesta: 'codigo', puntaje_max: '1.00', respuesta_texto: null,
  puntaje_obtenido: '0.25', estado_correccion: 'automatica', pendiente_revision: false, retroalimentacion: null,
  opciones: [], solucion_numerica: null, solucion_referencia: null, procedimiento: null,
  entrega_codigo: { estado: 'calificada', motivo: null, lenguaje: 'python3', codigo: 'print(8)', porcentaje: 25,
    entregado_en: '2026-12-16T12:00:00Z', calificado_en: '2026-12-16T12:01:00Z', casos: [
      { orden: 1, es_publico: true, peso: 25, estado: 'correcto' }, { orden: 2, es_publico: false, peso: 75, estado: 'incorrecto' },
    ] },
};
describe('DetalleCodigoDocente', () => {
  it('muestra código, porcentaje del motor y nota oficial por separado', () => {
    render(<DetalleCodigoDocente inciso={inciso} numeroPregunta={1} />);
    expect(screen.getByText('print(8)')).toBeTruthy();
    expect(screen.getAllByText('25%').length).toBe(2);
    expect(screen.getByText('0.25 / 1.00')).toBeTruthy();
    expect(screen.getByText('Oculto')).toBeTruthy();
    expect(screen.getByText('Incorrecto')).toBeTruthy();
  });
  it('no presenta una entrega inexistente como nota cero', () => {
    render(<DetalleCodigoDocente inciso={{ ...inciso, entrega_codigo: null, puntaje_obtenido: null }} numeroPregunta={1} />);
    expect(screen.getByText('Sin entrega disponible')).toBeTruthy();
  });
});
