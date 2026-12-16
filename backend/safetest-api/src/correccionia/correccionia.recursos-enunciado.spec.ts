import type { PreguntaRecurso } from '../preguntarecurso/entity/preguntarecurso.entity';
import { describirRecursos } from './correccionia.worker.store';

const recurso = (sobre: Partial<PreguntaRecurso>): PreguntaRecurso =>
  ({
    pregunta_id: 1,
    recurso: 'r',
    tipo: 'formula',
    contenido: null,
    ...sobre,
  }) as PreguntaRecurso;

describe('describirRecursos (lo que ve la IA del enunciado)', () => {
  it('incluye la fórmula LaTeX para que la IA vea la "expresión mostrada"', () => {
    const texto = describirRecursos([
      recurso({ tipo: 'formula', contenido: '\\lim_{x\\to 0}\\frac{x-\\sin x}{x^3}' }),
    ]);

    expect(texto).toContain('Recursos del enunciado');
    expect(texto).toContain('\\lim_{x\\to 0}');
  });

  it('convierte una tabla en filas de texto', () => {
    const texto = describirRecursos([
      recurso({
        tipo: 'tabla',
        contenido: JSON.stringify({ encabezado: true, filas: [['x', 'f(x)'], ['1', '2']] }),
      }),
    ]);

    expect(texto).toContain('x | f(x)');
    expect(texto).toContain('1 | 2');
  });

  it('avisa que hay imágenes que la IA no puede ver, sin inventar su contenido', () => {
    const texto = describirRecursos([recurso({ tipo: 'imagen', contenido: null })]);

    expect(texto).toContain('1 imagen(es) que no puedes ver');
  });

  it('devuelve vacío sin recursos y tolera tablas mal formadas', () => {
    expect(describirRecursos([])).toBe('');
    expect(describirRecursos([recurso({ tipo: 'tabla', contenido: '{no es json' })])).toBe('');
  });
});
