import { corregirObjetivasPresencial } from './correccion-presencial';

describe('corregirObjetivasPresencial', () => {
  const reglas = new Map();

  it('califica opciones y escala el puntaje al configurado en la asignación', () => {
    const resultado = corregirObjetivasPresencial(
      [
        {
          letra: 'a',
          tipo_respuesta: 'opcion_unica',
          puntaje_max: 2,
          opciones_correctas: [2],
        },
        {
          letra: 'b',
          tipo_respuesta: 'numerica',
          puntaje_max: 2,
          solucion: { valor_correcto: 5, tolerancia: 0 },
        },
      ],
      { a: { seleccionadas: [2] }, b: { numero: 1 } },
      10,
      reglas,
    );

    expect(resultado).toEqual({
      puntaje_obtenido: '5.00',
      detalle_puntaje: {
        a: { puntaje_obtenido: '5.00', puntaje_max: '5.00', estado: 'automatica' },
        b: { puntaje_obtenido: '0.00', puntaje_max: '5.00', estado: 'automatica' },
      },
      estado_correccion: 'automatica',
    });
  });

  it('mantiene pendientes las respuestas abiertas y aplica el descuento de procedimiento', () => {
    const resultado = corregirObjetivasPresencial(
      [
        {
          letra: 'a',
          tipo_respuesta: 'opcion_unica',
          puntaje_max: 10,
          opciones_correctas: [1],
        },
        { letra: 'b', tipo_respuesta: 'desarrollo', puntaje_max: 10 },
      ],
      { a: { seleccionadas: [1] }, b: { texto: 'respuesta abierta' } },
      20,
      reglas,
      new Set(),
      true,
    );

    expect(resultado.puntaje_obtenido).toBeNull();
    expect(resultado.estado_correccion).toBe('revision');
    expect(resultado.detalle_puntaje.a.puntaje_obtenido).toBe('6.00');
    expect(resultado.detalle_puntaje.b.puntaje_obtenido).toBeNull();
  });

  it('no inventa corrección automática si el docente desactivó una regla', () => {
    const resultado = corregirObjetivasPresencial(
      [{
        letra: 'a',
        tipo_respuesta: 'opcion_unica',
        puntaje_max: 1,
        opciones_correctas: [1],
      }],
      { a: { seleccionadas: [1] } },
      1,
      new Map([['opcion_unica', { activo: false, parametros: {} }]]),
    );

    expect(resultado.estado_correccion).toBe('revision');
    expect(resultado.detalle_puntaje.a.puntaje_obtenido).toBeNull();
  });
});
