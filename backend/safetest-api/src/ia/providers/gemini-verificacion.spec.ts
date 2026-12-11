import type { PreguntaIa } from '../ai.types';
import {
  decidirVerificacion,
  leerRespuestasVerificador,
  type RespuestaVerificador,
} from './gemini-verificacion';

const limite: PreguntaIa = {
  enunciado: 'Determine el valor del límite de la expresión mostrada.',
  tipo_respuesta: 'numerica',
  dificultad: 'media',
  valor_correcto: 0.5,
  tolerancia: 0.001,
};

const respuesta = (sobre: Partial<RespuestaVerificador> = {}): RespuestaVerificador => ({
  indice: 0,
  ambigua: false,
  comprobacion: null,
  ...sobre,
});

const comprobacionLimite = {
  tipo: 'limite' as const,
  expresion: '(sqrt(1+x) - 1 - (1/2)*x) / x^2',
  variable: 'x',
  punto: 0,
};

describe('decidirVerificacion — preguntas numéricas', () => {
  it('descarta la pregunta de la captura: la IA dijo 0.5 pero el cálculo da -0.125', () => {
    const decision = decidirVerificacion(limite, respuesta({ comprobacion: comprobacionLimite }), []);

    expect(decision.descartar).toBe(true);
    expect(decision.motivo).toContain('-0.125');
  });

  it('conserva y marca como verificada con cálculo cuando coincide', () => {
    const correcta = { ...limite, valor_correcto: -0.125 };
    const decision = decidirVerificacion(correcta, respuesta({ comprobacion: comprobacionLimite }), []);

    expect(decision.descartar).toBe(false);
    expect(decision.verificacion).toMatchObject({ estado: 'verificada', metodo: 'calculo' });
    expect(decision.verificacion.detalle).toContain('-0.125');
  });

  it('sin expresión calculable usa la estimación del verificador y descarta si difiere', () => {
    const mala = decidirVerificacion(limite, respuesta({ valor_estimado: -0.125 }), []);
    const buena = decidirVerificacion(limite, respuesta({ valor_estimado: 0.5 }), []);

    expect(mala.descartar).toBe(true);
    expect(buena.verificacion).toMatchObject({ estado: 'verificada', metodo: 'segunda_revision' });
  });

  it('si la expresión no se puede calcular cae a la estimación del verificador', () => {
    const decision = decidirVerificacion(
      limite,
      respuesta({
        comprobacion: { tipo: 'limite', expresion: 'abs(x)/x', variable: 'x', punto: 0 },
        valor_estimado: 0.5,
      }),
      [],
    );

    expect(decision.verificacion.metodo).toBe('segunda_revision');
  });

  it('sin ninguna comprobación se conserva marcada como sin verificar', () => {
    const decision = decidirVerificacion(limite, respuesta(), []);

    expect(decision).toMatchObject({ descartar: false, verificacion: { estado: 'sin_verificar' } });
  });
});

describe('decidirVerificacion — preguntas conceptuales', () => {
  const unica: PreguntaIa = {
    enunciado: '¿Dónde ocurre la fotosíntesis?',
    tipo_respuesta: 'opcion_unica',
    dificultad: 'facil',
    opciones: [
      { texto_opcion: 'Mitocondria', es_correcta: false },
      { texto_opcion: 'Cloroplasto', es_correcta: true },
    ],
    evidencia: 'La fotosíntesis ocurre en los cloroplastos de las células vegetales',
  };
  const materiales = [{ texto: 'La fotosíntesis ocurre en los cloroplastos de las células vegetales.' }];

  it('conserva y verifica cuando el verificador llega a la misma opción', () => {
    const decision = decidirVerificacion(unica, respuesta({ opciones_correctas: [1] }), materiales);

    expect(decision.descartar).toBe(false);
    expect(decision.verificacion).toMatchObject({
      estado: 'verificada',
      metodo: 'segunda_revision',
      evidencia_en_material: true,
    });
  });

  it('descarta si el verificador elige otra opción', () => {
    expect(decidirVerificacion(unica, respuesta({ opciones_correctas: [0] }), materiales).descartar).toBe(true);
  });

  it('descarta las preguntas que el verificador considera ambiguas', () => {
    const decision = decidirVerificacion(unica, respuesta({ ambigua: true, opciones_correctas: [1] }), materiales);

    expect(decision).toMatchObject({ descartar: true, motivo: 'ambigua' });
  });

  it('no marca la evidencia si la cita no está en el material', () => {
    const inventada = { ...unica, evidencia: 'Las mitocondrias producen la energía de la célula animal' };
    const decision = decidirVerificacion(inventada, respuesta({ opciones_correctas: [1] }), materiales);

    expect(decision.verificacion.evidencia_en_material).toBeUndefined();
  });

  it('en desarrollo descarta si la solución de referencia es incorrecta', () => {
    const abierta: PreguntaIa = {
      enunciado: 'Explica la fotosíntesis.',
      tipo_respuesta: 'desarrollo',
      dificultad: 'media',
      solucion_referencia: 'Ocurre en la mitocondria.',
    };

    expect(decidirVerificacion(abierta, respuesta({ solucion_correcta: false }), []).descartar).toBe(true);
    expect(decidirVerificacion(abierta, respuesta({ solucion_correcta: true }), []).descartar).toBe(false);
  });

  it('sin respuesta del verificador se conserva sin verificar (nunca se descarta por falta de dato)', () => {
    const decision = decidirVerificacion(unica, undefined, materiales);

    expect(decision).toMatchObject({ descartar: false, verificacion: { estado: 'sin_verificar' } });
  });
});

describe('leerRespuestasVerificador', () => {
  it('lee la respuesta y tolera cercas de código y datos mal formados', () => {
    const texto =
      '```json\n' +
      JSON.stringify({
        resultados: [
          { indice: 0, ambigua: false, opciones_correctas: [1] },
          { indice: 'x' },
          'no es objeto',
        ],
      }) +
      '\n```';

    const resultado = leerRespuestasVerificador(texto);

    expect(resultado.size).toBe(1);
    expect(resultado.get(0)?.opciones_correctas).toEqual([1]);
  });

  it('devuelve vacío si no es JSON', () => {
    expect(leerRespuestasVerificador('hola').size).toBe(0);
  });
});
