import { jest } from '@jest/globals';

import { cargarConfiguracionIa } from '../../config/ia.config';
import type { ClienteGemini, PeticionGemini, RespuestaGemini } from './gemini-client';
import { GeminiAiProvider } from './gemini-ai.provider';

const config = (env: Record<string, string> = {}) =>
  cargarConfiguracionIa({
    IA_PROVIDER: 'gemini',
    GEMINI_API_KEY: 'clave-de-prueba',
    GEMINI_MODEL: 'modelo-de-prueba',
    GEMINI_TIMEOUT_MS: '500',
    ...env,
  });

const respuesta = (cuerpo: unknown): RespuestaGemini => ({
  texto: JSON.stringify(cuerpo),
  motivoFinalizacion: 'STOP',
  bloqueo: null,
  tokens: { entrada: 1, salida: 1, total: 2 },
});

const numerica = (enunciado: string, valor: number) => ({
  enunciado,
  razonamiento: 'Paso a paso...',
  valor_correcto: valor,
  tolerancia: 0.001,
  explicacion: 'Se resuelve el límite.',
  recursos: [{ tipo: 'formula', latex: '\\lim_{x\\to 0}\\frac{\\sqrt{1+x}-1-\\frac{1}{2}x}{x^2}' }],
});

/** Cliente que responde en orden y recuerda las peticiones. */
function clienteCon(respuestas: (RespuestaGemini | Error)[]) {
  const peticiones: PeticionGemini[] = [];
  const cliente: ClienteGemini = {
    generarContenido: jest.fn(async (peticion: PeticionGemini) => {
      peticiones.push(peticion);
      const siguiente = respuestas.shift();
      if (!siguiente) throw new Error('Sin respuesta preparada');
      if (siguiente instanceof Error) throw siguiente;
      return siguiente;
    }),
  };
  return { cliente, peticiones };
}

const solicitud = {
  materia: 'Cálculo',
  tema: 'Límites',
  tipo_respuesta: 'numerica' as const,
  cantidad: 1,
  dificultad: 'media' as const,
  materiales: [{ titulo: 'Guía', texto: 'Límites de funciones con raíces.' }],
};

const comprobacion = {
  tipo: 'limite',
  expresion: '(sqrt(1+x) - 1 - (1/2)*x) / x^2',
  variable: 'x',
  punto: 0,
};

describe('GeminiAiProvider — verificación de preguntas generadas', () => {
  it('descarta la pregunta con resultado incorrecto y entrega la correcta (se pide una de más)', async () => {
    const { cliente, peticiones } = clienteCon([
      respuesta({
        preguntas: [
          numerica('Límite A (mal resuelto por la IA)', 0.5),
          numerica('Límite B', -0.125),
        ],
      }),
      respuesta({
        resultados: [
          { indice: 0, razonamiento: 'x', ambigua: false, comprobacion, valor_estimado: -0.125 },
          { indice: 1, razonamiento: 'x', ambigua: false, comprobacion, valor_estimado: -0.125 },
        ],
      }),
    ]);

    const resultado = await new GeminiAiProvider({ config: config(), cliente }).generarPreguntas(solicitud);

    // Pidió 1 + 1 de margen y entregó 1, la verificada.
    expect(peticiones[0].contenido).toContain('Cantidad de preguntas: 2');
    expect(resultado.preguntas).toHaveLength(1);
    expect(resultado.preguntas[0].enunciado).toBe('Límite B');
    expect(resultado.preguntas[0].verificacion).toMatchObject({ estado: 'verificada', metodo: 'calculo' });
  });

  it('la segunda revisión no recibe las respuestas propuestas y usa temperatura 0', async () => {
    const { cliente, peticiones } = clienteCon([
      respuesta({ preguntas: [numerica('Límite C', 0.123456), numerica('Límite D', 0.654321)] }),
      respuesta({ resultados: [] }),
    ]);

    await new GeminiAiProvider({ config: config(), cliente }).generarPreguntas(solicitud);

    const verificacion = peticiones[1];
    expect(verificacion.temperatura).toBe(0);
    expect(peticiones[0].temperatura).toBe(0.2);
    expect(verificacion.contenido).not.toContain('0.123456');
    expect(verificacion.contenido).not.toContain('valor_correcto');
    // Sí ve la fórmula del enunciado: es lo que debe transcribir y calcular.
    expect(verificacion.contenido).toContain('frac');
  });

  it('si la verificación falla, la generación no falla: entrega las preguntas sin verificar', async () => {
    const { cliente } = clienteCon([
      respuesta({ preguntas: [numerica('Límite E', -0.125), numerica('Límite F', -0.125)] }),
      new Error('Servicio no disponible'),
    ]);

    const resultado = await new GeminiAiProvider({ config: config(), cliente }).generarPreguntas(solicitud);

    expect(resultado.preguntas).toHaveLength(1);
    expect(resultado.preguntas[0].verificacion).toMatchObject({ estado: 'sin_verificar' });
  });

  it('falla de forma reintentable si ninguna pregunta supera la verificación', async () => {
    const { cliente } = clienteCon([
      respuesta({ preguntas: [numerica('Límite G', 0.5), numerica('Límite H', 0.5)] }),
      respuesta({
        resultados: [
          { indice: 0, razonamiento: 'x', ambigua: false, comprobacion, valor_estimado: -0.125 },
          { indice: 1, razonamiento: 'x', ambigua: false, comprobacion, valor_estimado: -0.125 },
        ],
      }),
    ]);

    await expect(
      new GeminiAiProvider({ config: config(), cliente }).generarPreguntas(solicitud),
    ).rejects.toThrow(/superó la verificación/);
  });

  it('con IA_VERIFICAR_PREGUNTAS=false hace una sola llamada y no pide preguntas de más', async () => {
    const { cliente, peticiones } = clienteCon([respuesta({ preguntas: [numerica('Límite I', 0.5)] })]);

    const resultado = await new GeminiAiProvider({
      config: config({ IA_VERIFICAR_PREGUNTAS: 'false' }),
      cliente,
    }).generarPreguntas(solicitud);

    expect(peticiones).toHaveLength(1);
    expect(peticiones[0].contenido).toContain('Cantidad de preguntas: 1');
    expect(resultado.preguntas[0].verificacion).toBeUndefined();
  });
});
