import { validarBorradorCodigo } from './borrador-codigo';

describe('validarBorradorCodigo', () => {
  it('conserva la indentación y saltos de línea', () => {
    const codigo = 'if True:\n    print(8)\n';
    expect(validarBorradorCodigo({ lenguaje: 'python3', codigo }, ['python3'])).toEqual({ lenguaje: 'python3', codigo });
  });
  it('admite borrar completamente el código', () => {
    expect(validarBorradorCodigo({ lenguaje: 'cpp', codigo: '' }, ['cpp']).codigo).toBe('');
  });
  it('rechaza un lenguaje no permitido', () => {
    expect(() => validarBorradorCodigo({ lenguaje: 'cpp', codigo: '' }, ['python3'])).toThrow();
  });
  it('rechaza tipos inválidos sin convertirlos', () => {
    expect(() => validarBorradorCodigo({ lenguaje: 'python3', codigo: 8 }, ['python3'])).toThrow();
    expect(() => validarBorradorCodigo(null, ['python3'])).toThrow();
  });
  it('comprueba bytes UTF-8 y caracteres NUL', () => {
    expect(() => validarBorradorCodigo({ lenguaje: 'cpp', codigo: 'ñ'.repeat(25_001) }, ['cpp'])).toThrow();
    expect(() => validarBorradorCodigo({ lenguaje: 'cpp', codigo: '\0' }, ['cpp'])).toThrow();
    expect(validarBorradorCodigo({ lenguaje: 'cpp', codigo: 'ñ'.repeat(25_000) }, ['cpp']).codigo.length).toBe(25_000);
  });
  it('no admite propiedades de calificación enviadas por el cliente', () => {
    expect(validarBorradorCodigo({ lenguaje: 'cpp', codigo: '', puntaje_obtenido: 100 }, ['cpp'])).toEqual({ lenguaje: 'cpp', codigo: '' });
  });
});
