import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import { prepararEntregaCodigo } from './entrega-codigo';
import type { ConfiguracionCodigo } from './configuracion-codigo';

function config(): ConfiguracionCodigo {
  return { lenguajes_permitidos: ['python3'], codigo_inicial: { python3: '# plantilla\n' }, casos: [
    { entrada: '1', salida_esperada: '1', peso: 40, es_publico: true },
    { entrada: '2', salida_esperada: '2', peso: 60, es_publico: false },
  ] };
}
describe('instantánea de entrega de programación', () => {
  it('conserva el código exacto, el máximo del banco y los casos ocultos', () => {
    const borrador = { lenguaje: 'python3', codigo: '  print(1)\n' };
    const configuracion = config();
    const entrega = prepararEntregaCodigo(borrador, configuracion, '1.00');
    strictEqual(entrega.estado, 'pendiente');
    strictEqual(entrega.motivo, null);
    deepStrictEqual(entrega.borrador, borrador);
    deepStrictEqual(entrega.configuracion, configuracion);
    strictEqual(entrega.puntaje_max, '1.00');
  });
  it('copia los datos para que los cambios posteriores no modifiquen la entrega', () => {
    const borrador = { lenguaje: 'python3', codigo: 'print(1)' };
    const configuracion = config();
    const entrega = prepararEntregaCodigo(borrador, configuracion, '1');
    borrador.codigo = 'otro'; configuracion.casos[1].salida_esperada = 'otro';
    strictEqual(entrega.borrador?.codigo, 'print(1)');
    strictEqual(entrega.configuracion?.casos[1].salida_esperada, '2');
  });
  it('no usa la plantilla cuando el estudiante no guardó un borrador', () => {
    const entrega = prepararEntregaCodigo(undefined, config(), '1');
    strictEqual(entrega.estado, 'pendiente'); strictEqual(entrega.borrador, null);
  });
  it('conserva un borrador vacío explícito', () => {
    const entrega = prepararEntregaCodigo({ lenguaje: 'python3', codigo: '' }, config(), '1');
    strictEqual(entrega.estado, 'pendiente'); strictEqual(entrega.borrador?.codigo, '');
  });
  it('no acepta campos de calificación enviados dentro del borrador', () => {
    const entrega = prepararEntregaCodigo({ lenguaje: 'python3', codigo: 'print(1)', puntaje: 100 }, config(), '1');
    deepStrictEqual(entrega.borrador, { lenguaje: 'python3', codigo: 'print(1)' });
  });
  it('conserva el código para revisión cuando no hay configuración válida', () => {
    const entrega = prepararEntregaCodigo({ lenguaje: 'python3', codigo: 'print(1)' }, null, '1');
    strictEqual(entrega.estado, 'requiere_revision'); strictEqual(entrega.motivo, 'configuracion_invalida');
    strictEqual(entrega.borrador?.codigo, 'print(1)'); strictEqual(entrega.configuracion, null);
  });
  it('marca un lenguaje no permitido para revisión', () => {
    const entrega = prepararEntregaCodigo({ lenguaje: 'cpp', codigo: 'int main() {}' }, config(), '1');
    strictEqual(entrega.motivo, 'lenguaje_no_permitido'); strictEqual(entrega.borrador?.lenguaje, 'cpp');
  });
  it('marca un borrador inválido para revisión', () => {
    const entrega = prepararEntregaCodigo({ lenguaje: 'python3', codigo: 'a\0' }, config(), '1');
    strictEqual(entrega.motivo, 'borrador_invalido'); strictEqual(entrega.borrador, null);
  });
  it('no permite un máximo inválido ni lo convierte en nota cero', () => {
    for (const maximo of ['0', '-1', 'NaN', null, 'Infinity', '']) {
      const entrega = prepararEntregaCodigo(null, config(), maximo);
      strictEqual(entrega.estado, 'requiere_revision'); strictEqual(entrega.motivo, 'puntaje_invalido');
      strictEqual(entrega.puntaje_max, null);
    }
  });
});
