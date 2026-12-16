import { describe, it } from '@jest/globals';
import { deepStrictEqual, equal, ok } from 'node:assert/strict';
import type { EntregaCodigo } from './entity/entrega-codigo.entity';
import { resultadoCodigoEstudiante } from './resultado-codigo-estudiante';

function entrega(cambios: Partial<EntregaCodigo> = {}): EntregaCodigo {
  return {
    estado: 'calificada', porcentaje: 25,
    borrador: { lenguaje: 'python3', codigo: 'print(8)\n' },
    configuracion: { lenguajes_permitidos: ['python3'], codigo_inicial: { python3: '# PLANTILLA' }, casos: [
      { entrada: 'PUBLICA', salida_esperada: '8', peso: 25, es_publico: true },
      { entrada: 'ENTRADA_SECRETA', salida_esperada: 'SALIDA_SECRETA', peso: 75, es_publico: false },
    ] },
    resultados: [{ orden: 1, estado: 'correcto' }, { orden: 2, estado: 'incorrecto' }],
    motivo: null, lease_token: 'TOKEN_SECRETO', ...cambios,
  } as EntregaCodigo;
}

describe('resultadoCodigoEstudiante', () => {
  it('devuelve el código propio y el porcentaje sin veredictos antes de publicar soluciones', () => {
    deepStrictEqual(resultadoCodigoEstudiante(entrega(), false), {
      lenguaje: 'python3', codigo: 'print(8)\n', porcentaje_motor: 25, casos_publicos: [],
    });
  });
  it('publica únicamente veredictos públicos y no modifica la entrega', () => {
    const original = entrega();
    const copia = JSON.parse(JSON.stringify(original));
    const resultado = resultadoCodigoEstudiante(original, true);
    deepStrictEqual(resultado.casos_publicos, [{ orden: 1, estado: 'correcto' }]);
    deepStrictEqual(original, copia);
  });
  it('no serializa datos de prueba, pesos ni motivos internos', () => {
    const json = JSON.stringify(resultadoCodigoEstudiante(entrega(), true));
    for (const palabra of ['ENTRADA_SECRETA', 'SALIDA_SECRETA', 'TOKEN_SECRETO', 'PLANTILLA', 'PUBLICA', 'peso', 'configuracion', 'salida_esperada', 'lease_token', 'motivo', 'incorrecto']) ok(!json.includes(palabra));
  });
  it('distingue una corrección manual de un cero del motor', () => {
    const manual = resultadoCodigoEstudiante(entrega({ estado: 'requiere_revision', porcentaje: null }), true);
    equal(manual.porcentaje_motor, null); deepStrictEqual(manual.casos_publicos, []);
    equal(resultadoCodigoEstudiante(entrega({ porcentaje: 0 }), false).porcentaje_motor, 0);
  });
  it('no necesita cargar configuración ni resultados antes de publicar soluciones', () => {
    const e = entrega(); Object.defineProperty(e, 'configuracion', { get() { throw new Error('No consultar'); } });
    Object.defineProperty(e, 'resultados', { get() { throw new Error('No consultar'); } });
    equal(resultadoCodigoEstudiante(e, false).porcentaje_motor, 25);
  });
  it('no publica veredictos de una instantánea incompleta', () => {
    deepStrictEqual(resultadoCodigoEstudiante(entrega({ resultados: [{ orden: 1, estado: 'correcto' }] }), true).casos_publicos, []);
  });
  it('conserva código vacío y tolera la falta de entrega válida', () => {
    equal(resultadoCodigoEstudiante(entrega({ borrador: { lenguaje: 'cpp', codigo: '' } }), false).codigo, '');
    equal(resultadoCodigoEstudiante(entrega({ borrador: null, configuracion: null }), true).codigo, null);
  });
});
