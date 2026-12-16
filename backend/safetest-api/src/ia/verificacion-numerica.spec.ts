import {
  calcularComprobacion,
  coincideConValor,
  leerComprobacion,
} from './verificacion-numerica';

const valorDe = (resultado: ReturnType<typeof calcularComprobacion>) =>
  resultado.estado === 'calculado' ? resultado.valor : null;

describe('calcularComprobacion', () => {
  it('calcula el límite de la captura: da -0.125, no 0.5', () => {
    // lim x→0 de (√(1+x) − 1 − x/2) / x²
    const resultado = calcularComprobacion({
      tipo: 'limite',
      expresion: '(sqrt(1+x) - 1 - (1/2)*x) / x^2',
      variable: 'x',
      punto: 0,
    });

    expect(valorDe(resultado)).toBeCloseTo(-0.125, 6);
  });

  it('calcula límites clásicos', () => {
    const casos: [string, number, number][] = [
      ['(x - sin(x)) / x^3', 0, 1 / 6],
      ['(cos(x) - 1) / x^2', 0, -0.5],
      ['(sqrt(1+x) - 1) / x', 0, 0.5],
      ['sin(x) / x', 0, 1],
      ['(exp(x) - 1) / x', 0, 1],
    ];

    for (const [expresion, punto, esperado] of casos) {
      const resultado = calcularComprobacion({ tipo: 'limite', expresion, variable: 'x', punto });
      expect(valorDe(resultado)).toBeCloseTo(esperado, 6);
    }
  });

  it('calcula el valor de una expresión, derivadas e integrales definidas', () => {
    expect(valorDe(calcularComprobacion({ tipo: 'valor', expresion: '(30 - 10) / 5' }))).toBe(4);
    expect(
      valorDe(calcularComprobacion({ tipo: 'derivada', expresion: 'x^3', variable: 'x', punto: 2 })),
    ).toBeCloseTo(12, 6);
    expect(
      valorDe(
        calcularComprobacion({ tipo: 'integral', expresion: 'x^2', variable: 'x', desde: 0, hasta: 3 }),
      ),
    ).toBeCloseTo(9, 6);
  });

  it('calcula límites al infinito y de sucesiones (n → ∞), como los de la captura', () => {
    const casos: [string, number][] = [
      // sucesión de la captura: n / (sqrt(n^2 + n) + n)  →  1/2
      ['n / (sqrt(n^2 + n) + n)', 0.5],
      // (n + n^3) / (2n^3 + n)  →  1/2
      ['(n + n^3) / (2*n^3 + n)', 0.5],
      // (1/n + 1/n^3) / (2 + 1/n^2)  →  0
      ['(1/n + 1/n^3) / (2 + 1/n^2)', 0],
      ['(1 + 1/n)^n', Math.E],
    ];

    for (const [expresion, esperado] of casos) {
      const resultado = calcularComprobacion({ tipo: 'limite_infinito', expresion, variable: 'n' });
      expect(valorDe(resultado)).toBeCloseTo(esperado, 5);
    }
  });

  it('el límite al infinito soporta -∞ y rechaza lo que diverge u oscila', () => {
    expect(
      valorDe(calcularComprobacion({ tipo: 'limite_infinito', expresion: '1/x', variable: 'x', direccion: 'menos_infinito' })),
    ).toBeCloseTo(0, 6);
    expect(calcularComprobacion({ tipo: 'limite_infinito', expresion: 'n^2', variable: 'n' }).estado).toBe('no_verificable');
    expect(calcularComprobacion({ tipo: 'limite_infinito', expresion: 'sin(n)', variable: 'n' }).estado).toBe('no_verificable');
  });

  it('no inventa un resultado cuando el límite no existe (laterales distintos)', () => {
    const resultado = calcularComprobacion({ tipo: 'limite', expresion: 'abs(x)/x', variable: 'x', punto: 0 });

    expect(resultado.estado).toBe('no_verificable');
  });

  it('no verifica expresiones inválidas, vacías o con resultado complejo', () => {
    expect(calcularComprobacion({ tipo: 'valor', expresion: '' }).estado).toBe('no_verificable');
    expect(calcularComprobacion({ tipo: 'valor', expresion: '2 +* 3' }).estado).toBe('no_verificable');
    expect(calcularComprobacion({ tipo: 'valor', expresion: 'sqrt(-4)' }).estado).toBe('no_verificable');
    expect(calcularComprobacion({ tipo: 'valor', expresion: '1/0' }).estado).toBe('no_verificable');
  });

  it('bloquea funciones peligrosas dentro de la expresión', () => {
    for (const expresion of ['evaluate("1+1")', 'parse("1+1")', 'import({a: 1})', 'createUnit("foo")']) {
      expect(calcularComprobacion({ tipo: 'valor', expresion }).estado).toBe('no_verificable');
    }
  });

  it('rechaza variables o límites mal definidos', () => {
    expect(
      calcularComprobacion({ tipo: 'limite', expresion: 'x', variable: 'x; y', punto: 0 }).estado,
    ).toBe('no_verificable');
    expect(calcularComprobacion({ tipo: 'limite', expresion: 'x', variable: 'x' }).estado).toBe(
      'no_verificable',
    );
    expect(
      calcularComprobacion({ tipo: 'integral', expresion: 'x', variable: 'x', desde: 3, hasta: 1 }).estado,
    ).toBe('no_verificable');
  });
});

describe('coincideConValor', () => {
  it('acepta redondeos pequeños y rechaza errores reales', () => {
    expect(coincideConValor(1 / 6, 0.167)).toBe(true);
    expect(coincideConValor(-0.125, 0.5)).toBe(false);
    expect(coincideConValor(2.04, 2, 0.05)).toBe(true);
  });
});

describe('leerComprobacion', () => {
  it('lee una comprobación válida y rechaza las mal formadas', () => {
    expect(leerComprobacion({ tipo: 'limite', expresion: 'x', variable: 'x', punto: 0 })).toMatchObject({
      tipo: 'limite',
      punto: 0,
    });
    expect(leerComprobacion({ tipo: 'otro', expresion: 'x' })).toBeNull();
    expect(leerComprobacion('x')).toBeNull();
    expect(leerComprobacion({ tipo: 'valor' })).toBeNull();
  });
});
