import { evidenciaEnMateriales, tokenizar } from './verificacion-evidencia';

const material = {
  texto:
    'La fotosíntesis es el proceso mediante el cual las plantas convierten la luz solar en energía química.\n' +
    'Ocurre en los cloroplastos, donde la clorofila absorbe principalmente luz roja y azul.',
};

describe('evidenciaEnMateriales', () => {
  it('encuentra una cita literal aunque cambien tildes, mayúsculas y saltos de línea', () => {
    expect(
      evidenciaEnMateriales('Ocurre en los CLOROPLASTOS, donde la clorofila absorbe', [material]),
    ).toBe(true);
  });

  it('tolera pequeños cambios de redacción', () => {
    expect(
      evidenciaEnMateriales('la clorofila absorbe luz roja y azul en los cloroplastos', [material]),
    ).toBe(true);
  });

  it('rechaza una cita inventada que no está en el material', () => {
    expect(
      evidenciaEnMateriales('Las mitocondrias producen ATP mediante la cadena respiratoria', [material]),
    ).toBe(false);
  });

  it('rechaza citas vacías o demasiado cortas', () => {
    expect(evidenciaEnMateriales(undefined, [material])).toBe(false);
    expect(evidenciaEnMateriales('luz solar', [material])).toBe(false);
  });
});

describe('tokenizar', () => {
  it('normaliza tildes y signos', () => {
    expect(tokenizar('¡Fotosíntesis, ÁCIDOS!')).toEqual(['fotosintesis', 'acidos']);
  });
});
