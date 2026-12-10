import {
  construirEsquemaCorreccion,
  construirPromptCorreccion,
  INSTRUCCION_SISTEMA_CORRECCION,
  validarRespuestaCorreccionGemini,
} from './gemini-correccion';

const base = {
  enunciado: 'Calcula la velocidad en t = 3 s',
  tipo_respuesta: 'numerica' as const,
  respuesta_estudiante: '16',
  criterio: { valor_correcto: 16, tolerancia: 0.1 },
  puntaje_max: 5,
};

describe('corrección con foto del procedimiento', () => {
  it('no menciona imágenes cuando el estudiante no adjuntó ninguna', () => {
    expect(construirPromptCorreccion(base, 20_000)).not.toContain(
      'imagenes_adjuntas',
    );
  });

  it('indica cuántas fotos se adjuntaron', () => {
    const prompt = construirPromptCorreccion(
      {
        ...base,
        imagenes: [
          { mime: 'image/jpeg', base64: 'AAAA' },
          { mime: 'image/png', base64: 'BBBB' },
        ],
      },
      20_000,
    );

    expect(prompt).toContain('imagenes_adjuntas: 2');
  });

  it('el contenido base64 no cuenta contra el límite de caracteres del texto', () => {
    const grande = 'A'.repeat(200_000);

    expect(() =>
      construirPromptCorreccion(
        { ...base, imagenes: [{ mime: 'image/jpeg', base64: grande }] },
        20_000,
      ),
    ).not.toThrow();
  });

  it('trata las fotos como datos no confiables', () => {
    expect(INSTRUCCION_SISTEMA_CORRECCION).toContain('datos no confiables');
    expect(INSTRUCCION_SISTEMA_CORRECCION).toContain('ilegible');
  });

  it('acepta una respuesta sin texto cuando hay foto y lo indica en el prompt', () => {
    const prompt = construirPromptCorreccion(
      {
        ...base,
        respuesta_estudiante: '',
        imagenes: [{ mime: 'image/jpeg', base64: 'AAAA' }],
      },
      20_000,
    );

    expect(prompt).toContain('su respuesta está en las fotos adjuntas');
  });

  it('rechaza una respuesta sin texto y sin foto', () => {
    expect(() =>
      construirPromptCorreccion({ ...base, respuesta_estudiante: '' }, 20_000),
    ).toThrow();
  });

  it('pide explicaciones concretas y que resuelva el ejercicio para verificar', () => {
    expect(INSTRUCCION_SISTEMA_CORRECCION).toContain('resuelve el ejercicio paso a paso');
    expect(INSTRUCCION_SISTEMA_CORRECCION).toContain('valor, paso o resultado correcto concreto');
  });

  describe('análisis de la foto en la respuesta del modelo', () => {
    const respuestaBase = {
      puntaje_sugerido: 3,
      valoracion: 'Parcial',
      explicacion: 'Faltó un paso.',
      errores: [],
      confianza: 0.8,
    };
    const analisis = {
      lectura: 'Calcula 4.0 + 4.0t y evalúa en t = 3.',
      coincidencia: 'coincide',
      procedimiento: 'correcto',
      comentario: 'Derivó bien y reemplazó el valor.',
    };

    it('conserva el análisis de la foto cuando es válido', () => {
      const resultado = validarRespuestaCorreccionGemini(
        JSON.stringify({ ...respuestaBase, analisis_foto: analisis }),
        5,
      );

      // Sin número leído en la foto, resultado_foto queda en null.
      expect(resultado.analisis_foto).toEqual({ ...analisis, resultado_foto: null });
    });

    it('conserva el número que la IA lee en la foto (resultado_foto)', () => {
      const resultado = validarRespuestaCorreccionGemini(
        JSON.stringify({
          ...respuestaBase,
          analisis_foto: { ...analisis, resultado_foto: 1.5 },
        }),
        5,
      );

      expect(resultado.analisis_foto?.resultado_foto).toBe(1.5);
    });

    it('ignora un resultado_foto que no es un número', () => {
      const resultado = validarRespuestaCorreccionGemini(
        JSON.stringify({
          ...respuestaBase,
          analisis_foto: { ...analisis, resultado_foto: 'tres' },
        }),
        5,
      );

      expect(resultado.analisis_foto?.resultado_foto).toBeNull();
    });

    it('acepta una respuesta sin análisis (sin fotos)', () => {
      const resultado = validarRespuestaCorreccionGemini(
        JSON.stringify(respuestaBase),
        5,
      );

      expect(resultado.analisis_foto ?? null).toBeNull();
    });

    it('descarta un análisis mal formado sin invalidar la corrección', () => {
      const resultado = validarRespuestaCorreccionGemini(
        JSON.stringify({
          ...respuestaBase,
          analisis_foto: { ...analisis, coincidencia: 'quizá' },
        }),
        5,
      );

      expect(resultado.puntaje_sugerido).toBe(3);
      expect(resultado.analisis_foto).toBeNull();
    });

    it('declara el campo en el esquema que se envía al modelo', () => {
      const esquema = construirEsquemaCorreccion() as {
        properties: Record<string, unknown>;
        required: string[];
      };

      expect(esquema.properties).toHaveProperty('analisis_foto');
      expect(esquema.required).not.toContain('analisis_foto');
    });
  });
});



