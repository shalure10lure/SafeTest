import {
  aplicarConsistenciaNumerica,
  leerNumero,
  numerosCoinciden,
  type ResultadoAjustable,
} from './correccionia.consistencia';

// Resultado "optimista" de la IA: da el puntaje máximo y dice que todo coincide.
function resultadoIa(sobre: Partial<ResultadoAjustable> = {}): ResultadoAjustable {
  return {
    puntaje_sugerido: 1,
    valoracion: 'Respuesta correcta',
    explicacion: 'La IA dice que todo está bien.',
    errores: [],
    confianza: 1,
    analisis_foto: null,
    ...sobre,
  };
}

const entrada = (sobre = {}) => ({
  tipo_respuesta: 'numerica',
  respuesta_estudiante: '2',
  criterio: { valor_correcto: 2 },
  puntaje_max: 1,
  con_fotos: true,
  ...sobre,
});

// Resultado de la IA con foto: `resultadoFoto` es el número que dice haber leído.
const conFoto = (resultadoFoto: number | null) =>
  resultadoIa({
    analisis_foto: {
      lectura: 'Desarrollo.',
      coincidencia: 'coincide',
      procedimiento: 'correcto',
      comentario: 'Bien.',
      resultado_foto: resultadoFoto,
    },
  });

describe('leerNumero', () => {
  it('acepta decimales con punto o coma, signo y fracciones', () => {
    expect(leerNumero('0,5')).toBe(0.5);
    expect(leerNumero(' -1.5 ')).toBe(-1.5);
    expect(leerNumero('1/6')).toBeCloseTo(0.16667, 4);
  });

  it('rechaza texto, vacío y divisiones entre cero', () => {
    expect(leerNumero('')).toBeNull();
    expect(leerNumero('2 cm')).toBeNull();
    expect(leerNumero('1/0')).toBeNull();
  });
});

describe('numerosCoinciden', () => {
  it('usa la tolerancia del docente o, si no hay, 0,5 % del valor', () => {
    expect(numerosCoinciden(0.167, 1 / 6)).toBe(true);
    expect(numerosCoinciden(1.5, 0.5)).toBe(false);
    expect(numerosCoinciden(2.05, 2, 0.1)).toBe(true);
    expect(numerosCoinciden(2.2, 2, 0.1)).toBe(false);
  });
});

describe('aplicarConsistenciaNumerica', () => {
  it('no toca incisos que no son numéricos ni los que no tienen valor correcto', () => {
    const base = resultadoIa();
    expect(aplicarConsistenciaNumerica(base, entrada({ tipo_respuesta: 'desarrollo' }))).toBe(base);
    expect(aplicarConsistenciaNumerica(base, entrada({ criterio: {} }))).toBe(base);
  });

  it('respuesta correcta y foto coherente: respeta la propuesta de la IA', () => {
    const resultado = aplicarConsistenciaNumerica(conFoto(2), entrada());

    expect(resultado.puntaje_sugerido).toBe(1);
    expect(resultado.errores).toEqual([]);
    expect(resultado.analisis_foto?.coincidencia).toBe('coincide');
  });

  it('escribió 2 pero la foto termina en 3: no coincide y solo vale la parte de la respuesta', () => {
    const resultado = aplicarConsistenciaNumerica(conFoto(3), entrada());

    expect(resultado.analisis_foto?.coincidencia).toBe('no_coincide');
    expect(resultado.analisis_foto?.procedimiento).toBe('incorrecto');
    expect(resultado.puntaje_sugerido).toBe(0.6);
    expect(resultado.errores[0].tipo).toBe('procedimiento_incoherente');
    expect(resultado.confianza).toBeLessThanOrEqual(0.6);
  });

  it('sin respuesta escrita se toma la foto; si no es el valor correcto vale 0 aunque la IA diga que coincide', () => {
    const resultado = aplicarConsistenciaNumerica(
      conFoto(1.5),
      entrada({ respuesta_estudiante: '', criterio: { valor_correcto: 0.5 } }),
    );

    expect(resultado.puntaje_sugerido).toBe(0);
    expect(resultado.valoracion).toBe('Respuesta incorrecta');
    expect(resultado.analisis_foto?.coincidencia).toBe('solo_foto');
    expect(resultado.errores[0].tipo).toBe('resultado_incorrecto');
    expect(resultado.explicacion).toContain('0.5');
  });

  it('una respuesta escrita incorrecta nunca suma puntos', () => {
    const resultado = aplicarConsistenciaNumerica(
      resultadoIa(),
      entrada({ respuesta_estudiante: '3', con_fotos: false }),
    );

    expect(resultado.puntaje_sugerido).toBe(0);
  });

  it('foto ilegible con respuesta correcta: puntaje parcial y aviso para repetir la foto', () => {
    const resultado = aplicarConsistenciaNumerica(
      resultadoIa({
        analisis_foto: {
          lectura: 'No se lee.',
          coincidencia: 'ilegible',
          procedimiento: 'no_evaluable',
          comentario: 'Borrosa.',
          resultado_foto: null,
        },
      }),
      entrada(),
    );

    expect(resultado.puntaje_sugerido).toBe(0.6);
    expect(resultado.errores[0].tipo).toBe('foto_ilegible');
  });

  it('si la respuesta escrita no es un número (texto libre) no se juzga', () => {
    const base = conFoto(2);
    expect(aplicarConsistenciaNumerica(base, entrada({ respuesta_estudiante: 'dos cm' }))).toBe(base);
  });

  it('acepta respuestas equivalentes (0,167 y 1/6)', () => {
    const resultado = aplicarConsistenciaNumerica(
      conFoto(1 / 6),
      entrada({ respuesta_estudiante: '0,167', criterio: { valor_correcto: 1 / 6 } }),
    );

    expect(resultado.puntaje_sugerido).toBe(1);
  });
});
