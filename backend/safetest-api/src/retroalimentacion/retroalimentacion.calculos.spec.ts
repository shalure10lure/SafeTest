import {
  calcularPorcentaje,
  clasificarNivel,
  construirRetroalimentacion,
  estadoInciso,
} from './retroalimentacion.calculos';
import type {
  IncisoCalculo,
  PreguntaCalculo,
} from './retroalimentacion.types';

function pregunta(
  sobrescribir: Partial<PreguntaCalculo> = {},
): PreguntaCalculo {
  return {
    pregunta_id: 1,
    orden: 1,
    tema_id: 10,
    nombre_tema: 'Álgebra',
    puntaje_max: 10,
    puntaje_obtenido: 8,
    ...sobrescribir,
  };
}

function inciso(sobrescribir: Partial<IncisoCalculo> = {}): IncisoCalculo {
  return {
    pregunta_id: 1,
    orden: 1,
    letra: 'a',
    tema_id: 10,
    nombre_tema: 'Álgebra',
    enunciado: 'Resuelve la ecuación',
    enunciado_inciso: 'Halla el valor de x',
    puntaje_max: 5,
    puntaje_obtenido: 5,
    estado: 'correcto',
    es_error: false,
    explicacion_error: null,
    explicacion: null,
    retroalimentacion: null,
    respuesta_estudiante: 'x = 3',
    respuesta_correcta: null,
    ...sobrescribir,
  };
}

describe('calcularPorcentaje', () => {
  it('convierte el puntaje a escala 0-100 con dos decimales', () => {
    expect(calcularPorcentaje(7, 10)).toBe(70);
    expect(calcularPorcentaje(1, 3)).toBe(33.33);
  });

  it('devuelve null cuando el máximo no permite medir el desempeño', () => {
    expect(calcularPorcentaje(5, 0)).toBeNull();
    expect(calcularPorcentaje(5, Number.NaN)).toBeNull();
  });

  it('limita el porcentaje al rango 0-100', () => {
    expect(calcularPorcentaje(12, 10)).toBe(100);
    expect(calcularPorcentaje(-2, 10)).toBe(0);
  });
});

describe('clasificarNivel', () => {
  it('aplica las bandas fortaleza, en proceso y dificultad', () => {
    expect(clasificarNivel(70)).toBe('fortaleza');
    expect(clasificarNivel(85)).toBe('fortaleza');
    expect(clasificarNivel(69.99)).toBe('en_proceso');
    expect(clasificarNivel(50)).toBe('en_proceso');
    expect(clasificarNivel(49.99)).toBe('dificultad');
    expect(clasificarNivel(0)).toBe('dificultad');
  });

  it('no clasifica sin porcentaje', () => {
    expect(clasificarNivel(null)).toBeNull();
  });
});

describe('estadoInciso', () => {
  it('reconoce respuestas correctas, parciales e incorrectas', () => {
    expect(estadoInciso(5, 5, true)).toBe('correcto');
    expect(estadoInciso(2.5, 5, true)).toBe('parcial');
    expect(estadoInciso(0, 5, true)).toBe('incorrecto');
  });

  it('marca como sin respuesta cuando el estudiante no contestó', () => {
    expect(estadoInciso(0, 5, false)).toBe('sin_respuesta');
  });

  it('no considera correcto un inciso sin máximo válido', () => {
    expect(estadoInciso(0, 0, true)).toBe('incorrecto');
  });
});

describe('construirRetroalimentacion', () => {
  const preguntas: PreguntaCalculo[] = [
    pregunta({
      pregunta_id: 1,
      orden: 1,
      tema_id: 10,
      nombre_tema: 'Álgebra',
      puntaje_max: 10,
      puntaje_obtenido: 8,
    }),
    pregunta({
      pregunta_id: 2,
      orden: 2,
      tema_id: 10,
      nombre_tema: 'Álgebra',
      puntaje_max: 10,
      puntaje_obtenido: 6,
    }),
    pregunta({
      pregunta_id: 3,
      orden: 3,
      tema_id: 20,
      nombre_tema: 'Geometría',
      puntaje_max: 10,
      puntaje_obtenido: 3,
    }),
  ];

  const incisos: IncisoCalculo[] = [
    inciso({ pregunta_id: 1, letra: 'a', tema_id: 10, puntaje_obtenido: 5 }),
    inciso({
      pregunta_id: 1,
      letra: 'b',
      tema_id: 10,
      puntaje_obtenido: 3,
      estado: 'parcial',
      es_error: true,
      explicacion_error: 'Obtuviste 3.00 de 5.00 puntos.',
    }),
    inciso({
      pregunta_id: 2,
      letra: 'a',
      tema_id: 10,
      puntaje_obtenido: 0,
      estado: 'incorrecto',
      es_error: true,
      explicacion_error: 'No obtuviste puntos.',
    }),
    inciso({
      pregunta_id: 3,
      letra: 'a',
      tema_id: 20,
      nombre_tema: 'Geometría',
      puntaje_obtenido: 0,
      estado: 'sin_respuesta',
      es_error: true,
      explicacion_error: 'No registraste una respuesta.',
      respuesta_estudiante: null,
    }),
  ];

  it('agrega los puntajes por tema y clasifica cada banda', () => {
    const resultado = construirRetroalimentacion({
      preguntas,
      incisos,
      nota_final: 17,
      puntaje_total: 30,
    });

    expect(resultado.temas).toHaveLength(2);

    const algebra = resultado.temas.find((tema) => tema.tema_id === 10);
    expect(algebra?.puntaje_obtenido).toBe(14);
    expect(algebra?.puntaje_max).toBe(20);
    expect(algebra?.porcentaje).toBe(70);
    expect(algebra?.nivel).toBe('fortaleza');

    const geometria = resultado.temas.find((tema) => tema.tema_id === 20);
    expect(geometria?.porcentaje).toBe(30);
    expect(geometria?.nivel).toBe('dificultad');
  });

  it('lista fortalezas y temas a reforzar con recomendaciones', () => {
    const resultado = construirRetroalimentacion({
      preguntas,
      incisos,
      nota_final: 17,
      puntaje_total: 30,
    });

    expect(resultado.fortalezas.map((tema) => tema.nombre_tema)).toEqual([
      'Álgebra',
    ]);
    expect(resultado.temas_a_reforzar.map((tema) => tema.nombre_tema)).toEqual([
      'Geometría',
    ]);
    expect(resultado.temas_a_consolidar).toHaveLength(0);

    expect(
      resultado.recomendaciones.some((texto) =>
        texto.includes('Refuerza «Geometría»'),
      ),
    ).toBe(true);
    expect(
      resultado.recomendaciones.some((texto) =>
        texto.includes('Revisa la explicación'),
      ),
    ).toBe(true);
  });

  it('resume aciertos, errores y el porcentaje general', () => {
    const resultado = construirRetroalimentacion({
      preguntas,
      incisos,
      nota_final: 17,
      puntaje_total: 30,
    });

    expect(resultado.resumen.porcentaje_general).toBe(56.67);
    expect(resultado.resumen.preguntas_totales).toBe(3);
    expect(resultado.resumen.preguntas_con_puntaje_completo).toBe(0);
    expect(resultado.resumen.incisos_totales).toBe(4);
    expect(resultado.resumen.incisos_correctos).toBe(1);
    expect(resultado.resumen.incisos_parciales).toBe(1);
    expect(resultado.resumen.incisos_incorrectos).toBe(1);
    expect(resultado.resumen.incisos_sin_respuesta).toBe(1);
    expect(resultado.resumen.fortalezas).toBe(1);
    expect(resultado.resumen.dificultades).toBe(1);
  });

  it('calcula el porcentaje de cada inciso sin alterar sus datos', () => {
    const resultado = construirRetroalimentacion({
      preguntas,
      incisos,
      nota_final: 17,
      puntaje_total: 30,
    });

    expect(resultado.incisos[1].porcentaje).toBe(60);
    expect(resultado.incisos[1].explicacion_error).toContain('3.00');
  });

  it('no inventa un porcentaje general si falta la nota o el total', () => {
    const resultado = construirRetroalimentacion({
      preguntas: [],
      incisos: [],
      nota_final: null,
      puntaje_total: 30,
    });

    expect(resultado.resumen.porcentaje_general).toBeNull();
    expect(resultado.recomendaciones).toHaveLength(1);
  });

  it('conserva las explicaciones restringidas tal como llegaron', () => {
    const resultado = construirRetroalimentacion({
      preguntas,
      incisos: [
        inciso({
          explicacion: null,
          respuesta_correcta: null,
        }),
      ],
      nota_final: 8,
      puntaje_total: 10,
    });

    // La función pura no revela nada: solo transporta lo autorizado.
    expect(resultado.incisos[0].explicacion).toBeNull();
    expect(resultado.incisos[0].respuesta_correcta).toBeNull();
  });
});
