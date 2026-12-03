import {
  validarAmpliacionTiempo,
  type TiempoActual,
} from './tiempo-evaluacion';

describe('validarAmpliacionTiempo', () => {
  const ahora = new Date('2026-12-01T12:00:00.000Z');
  const base: TiempoActual = {
    estado: 'publicado',
    duracion_min: 60,
    disponible_desde: new Date('2026-12-01T10:00:00.000Z'),
    disponible_hasta: new Date('2026-12-01T14:00:00.000Z'),
  };

  it('acepta aumentar la duración dentro de la ventana', () => {
    expect(validarAmpliacionTiempo(base, { duracion_min: 90 }, ahora).duracion_min).toBe(90);
  });

  it('acepta ampliar el cierre', () => {
    const nuevo = new Date('2026-12-01T16:00:00.000Z');

    expect(
      validarAmpliacionTiempo(base, { disponible_hasta: nuevo }, ahora).disponible_hasta,
    ).toEqual(nuevo);
  });

  it('rechaza reducir el tiempo', () => {
    expect(() => validarAmpliacionTiempo(base, { duracion_min: 30 }, ahora)).toThrow(
      /menor que la actual/,
    );
    expect(() =>
      validarAmpliacionTiempo(
        base,
        { disponible_hasta: new Date('2026-12-01T13:00:00.000Z') },
        ahora,
      ),
    ).toThrow(/anterior a la actual/);
  });

  it('rechaza si no cambia nada o no se indica nada', () => {
    expect(() => validarAmpliacionTiempo(base, { duracion_min: 60 }, ahora)).toThrow(/no amplían/);
    expect(() => validarAmpliacionTiempo(base, {}, ahora)).toThrow(/Indica la nueva/);
  });

  it('rechaza una duración mayor que la ventana', () => {
    expect(() => validarAmpliacionTiempo(base, { duracion_min: 300 }, ahora)).toThrow(
      /ventana de disponibilidad/,
    );
  });

  it('rechaza borradores y evaluaciones ya finalizadas', () => {
    expect(() =>
      validarAmpliacionTiempo({ ...base, estado: 'borrador' }, { duracion_min: 90 }, ahora),
    ).toThrow(/publicada/);
    expect(() =>
      validarAmpliacionTiempo(
        { ...base, disponible_hasta: new Date('2026-12-01T11:00:00.000Z') },
        { duracion_min: 90 },
        ahora,
      ),
    ).toThrow(/ya finalizó/);
  });
});
