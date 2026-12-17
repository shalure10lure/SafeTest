import {
  calcularNotaFinal,
  corregirNombreArchivo,
  describirCambios,
  estadoVentana,
  mezclar,
  nombreEquipo,
  promedio,
  recortarTexto,
  separarTituloDescripcion,
  siguienteNumeroEquipo,
  tamanosDeEquipos,
} from './evaluacion-grupal.utils';

describe('evaluacion-grupal.utils', () => {
  describe('calcularNotaFinal', () => {
    it.each([
      [90, null, 100, 90],
      [null, 80, 0, 80],
      [0, null, 100, 0],
      [null, 0, 0, 0],
      [90, 80, 70, 87],
      [90, 80, 50, 85],
      [90, null, 50, null],
    ])('grupal %s, individual %s, peso %s', (g, i, peso, esperado) => {
      expect(calcularNotaFinal(g, i, peso, 'mixta')).toBe(esperado);
    });

    it('aplica la ponderación del ejemplo del alcance (90 grupal, 80 individual, 70/30 = 87)', () => {
      expect(calcularNotaFinal(90, 80, 70, 'mixta')).toBe(87);
    });

    it('queda pendiente si falta alguna nota (no asume cero)', () => {
      expect(calcularNotaFinal(90, null, 70, 'mixta')).toBeNull();
      expect(calcularNotaFinal(null, 80, 70, 'mixta')).toBeNull();
    });

    it('con 100% grupal ignora la individual y con 0% ignora la grupal', () => {
      expect(calcularNotaFinal(80, 40, 100, 'mixta')).toBe(80);
      expect(calcularNotaFinal(80, 40, 0, 'mixta')).toBe(40);
    });

    it('redondea a dos decimales', () => {
      expect(calcularNotaFinal(85.55, 70.33, 60, 'mixta')).toBe(79.46);
    });

    it('calcula el proyecto de documento solo con la nota del equipo', () => {
      expect(calcularNotaFinal(87.25, null, 70, 'documento')).toBe(87.25);
      expect(calcularNotaFinal(null, null, 70, 'documento')).toBeNull();
    });
  });

  describe('estadoVentana', () => {
    const base = { estado: 'publicada', disponible_desde: null, disponible_hasta: null };
    const ahora = new Date('2026-12-13T12:00:00Z');

    it('un borrador nunca está abierto', () => {
      expect(estadoVentana({ ...base, estado: 'borrador' }, ahora)).toBe('borrador');
    });
    it('sin fechas está abierta', () => {
      expect(estadoVentana(base, ahora)).toBe('abierta');
    });
    it('antes de la fecha de inicio es próxima', () => {
      expect(
        estadoVentana({ ...base, disponible_desde: new Date('2026-12-14T00:00:00Z') }, ahora),
      ).toBe('proxima');
    });
    it('después de la fecha límite está cerrada', () => {
      expect(
        estadoVentana({ ...base, disponible_hasta: new Date('2026-12-12T00:00:00Z') }, ahora),
      ).toBe('cerrada');
    });
  });

  describe('tamanosDeEquipos', () => {
    it('reparte parejo', () => {
      expect(tamanosDeEquipos(10, 3)).toEqual([3, 3, 2, 2]);
      expect(tamanosDeEquipos(9, 3)).toEqual([3, 3, 3]);
      expect(tamanosDeEquipos(7, 3)).toEqual([3, 2, 2]);
    });
    it('evita equipos de un solo integrante cuando es posible', () => {
      expect(tamanosDeEquipos(4, 3)).toEqual([2, 2]);
    });
    it('suma siempre el total y respeta el máximo', () => {
      for (let total = 1; total <= 60; total += 1) {
        for (let maximo = 2; maximo <= 6; maximo += 1) {
          const tamanos = tamanosDeEquipos(total, maximo);
          expect(tamanos.reduce((a, b) => a + b, 0)).toBe(total);
          expect(Math.max(...tamanos)).toBeLessThanOrEqual(maximo);
        }
      }
    });
    it('sin estudiantes no crea equipos', () => {
      expect(tamanosDeEquipos(0, 3)).toEqual([]);
    });
  });

  describe('mezclar', () => {
    it('conserva los elementos y no modifica la lista original', () => {
      const original = [1, 2, 3, 4, 5];
      const resultado = mezclar(original, () => 0.3);
      expect([...resultado].sort()).toEqual(original);
      expect(original).toEqual([1, 2, 3, 4, 5]);
    });
  });

  describe('nombres de equipo', () => {
    it('formatea con dos dígitos', () => {
      expect(nombreEquipo(3)).toBe('Equipo 03');
    });
    it('usa el primer número libre', () => {
      expect(siguienteNumeroEquipo(['Equipo 01', 'Equipo 02', 'Equipo 04'])).toBe(3);
      expect(siguienteNumeroEquipo([])).toBe(1);
    });
  });

  it('promedio y recorte', () => {
    expect(promedio([4, 5, 3])).toBe(4);
    expect(promedio([])).toBeNull();
    expect(recortarTexto('abcdef', 3)).toEqual({ texto: 'abc', recortado: true });
    expect(recortarTexto('abc', 3)).toEqual({ texto: 'abc', recortado: false });
  });

  describe('describirCambios', () => {
    const base = {
      titulo: 'Proyecto',
      descripcion: null,
      instrucciones: 'Haz esto',
      rubrica: null,
      ver_otros_equipos: false,
      ponderacion_grupal: 70,
      evaluacion_pares: true,
      disponible_desde: null,
      disponible_hasta: new Date('2026-12-20T20:00:00Z'),
    };

    it('sin cambios no genera avisos', () => {
      expect(describirCambios(base, { ...base })).toEqual([]);
    });

    it('describe en lenguaje claro lo que cambió', () => {
      const frases = describirCambios(base, {
        ...base,
        instrucciones: 'Haz otra cosa',
        ponderacion_grupal: 60,
        disponible_hasta: new Date('2026-12-22T20:00:00Z'),
      });
      expect(frases).toContain('Se actualizaron las instrucciones.');
      expect(frases).toContain('Cambió el peso de las notas: 60% equipo y 40% individual.');
      expect(frases.some((f) => f.startsWith('Nueva fecha límite:'))).toBe(true);
      expect(frases).toHaveLength(3);
    });

    it('avisa cuando se quita la fecha límite', () => {
      expect(describirCambios(base, { ...base, disponible_hasta: null })).toEqual(['Se quitó la fecha límite.']);
    });

    it('describe el cambio de visibilidad de la composición de equipos', () => {
      expect(describirCambios(base, { ...base, ver_otros_equipos: true })).toContain(
        'Ahora podrás ver la composición de los demás equipos.',
      );
    });
  });
});

describe('corregirNombreArchivo', () => {
  const original = 'PROYECTO GRUPAL ANÁLISIS Y DISEÑO D.txt';
  const comoLlegaDeMulter = Buffer.from(original, 'utf8').toString('latin1');

  it('recupera tildes y Ñ decodificadas como latin1', () => {
    expect(comoLlegaDeMulter).not.toBe(original);
    expect(corregirNombreArchivo(comoLlegaDeMulter)).toBe(original);
  });

  it('no decodifica dos veces un nombre ya correcto', () => {
    expect(corregirNombreArchivo(original)).toBe(original);
    expect(corregirNombreArchivo(corregirNombreArchivo(comoLlegaDeMulter))).toBe(original);
    expect(corregirNombreArchivo('canción año.pdf')).toBe('canción año.pdf');
  });

  it('respeta ASCII, vacío y nulos', () => {
    expect(corregirNombreArchivo('informe.pdf')).toBe('informe.pdf');
    expect(corregirNombreArchivo('')).toBe('');
    expect(corregirNombreArchivo(null)).toBeNull();
  });
});

describe('separarTituloDescripcion', () => {
  it('separa las etiquetas pegadas en el título', () => {
    expect(separarTituloDescripcion('Título: Investigar antecedentes Descripción: Buscar tres fuentes y resumirlas')).toEqual({
      titulo: 'Investigar antecedentes',
      descripcion: 'Buscar tres fuentes y resumirlas',
    });
    expect(separarTituloDescripcion('Titulo: Diagramas\nDescripcion: Clases y secuencia')).toEqual({
      titulo: 'Diagramas',
      descripcion: 'Clases y secuencia',
    });
  });

  it('quita etiquetas sueltas y respeta campos ya separados', () => {
    expect(separarTituloDescripcion('Título: Redactar conclusiones', 'Descripción: Una página')).toEqual({
      titulo: 'Redactar conclusiones',
      descripcion: 'Una página',
    });
    expect(separarTituloDescripcion('Revisar el informe', 'Ortografía y formato')).toEqual({
      titulo: 'Revisar el informe',
      descripcion: 'Ortografía y formato',
    });
    expect(separarTituloDescripcion('Solo título')).toEqual({ titulo: 'Solo título', descripcion: null });
  });

  it('pasa las líneas extra del título a la descripción', () => {
    expect(separarTituloDescripcion('Preparar exposición\nCon diapositivas', null)).toEqual({
      titulo: 'Preparar exposición',
      descripcion: 'Con diapositivas',
    });
  });
});
