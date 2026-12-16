import { describe, it } from '@jest/globals';
import { deepStrictEqual, equal, ok } from 'node:assert/strict';
import type { EntregaCodigo } from './entity/entrega-codigo.entity';
import { detalleEntregaCodigo } from './detalle-entrega-codigo';

function entrega(cambios: Partial<EntregaCodigo> = {}): EntregaCodigo {
  return {
    estado: 'calificada', motivo: null, porcentaje: 25,
    entregado_en: new Date('2026-12-16T12:00:00Z'), calificado_en: new Date('2026-12-16T12:01:00Z'),
    borrador: { lenguaje: 'python3', codigo: 'print(8)\n' },
    configuracion: { lenguajes_permitidos: ['python3'], codigo_inicial: { python3: '# PLANTILLA' }, casos: [
      { entrada: 'PUBLICA', salida_esperada: '8', peso: 25, es_publico: true },
      { entrada: 'ENTRADA_SECRETA', salida_esperada: 'SALIDA_SECRETA', peso: 75, es_publico: false },
    ] },
    resultados: [{ orden: 1, estado: 'correcto' }, { orden: 2, estado: 'incorrecto' }],
    lease_token: 'TOKEN_SECRETO', ...cambios,
  } as EntregaCodigo;
}

describe('detalleEntregaCodigo', () => {
  it('proyecta el código y los veredictos ponderados sin alterar la entrega', () => {
    const original = entrega(); const copia = structuredClone(original);
    const vista = detalleEntregaCodigo(original);
    equal(vista.codigo, 'print(8)\n'); equal(vista.porcentaje, 25);
    deepStrictEqual(vista.casos, [{ orden: 1, peso: 25, es_publico: true, estado: 'correcto' }, { orden: 2, peso: 75, es_publico: false, estado: 'incorrecto' }]);
    deepStrictEqual(original, copia);
  });
  it('no incluye entradas, salidas, configuración ni token de reserva', () => {
    const json = JSON.stringify(detalleEntregaCodigo(entrega()));
    for (const palabra of ['ENTRADA_SECRETA', 'SALIDA_SECRETA', 'TOKEN_SECRETO', 'PLANTILLA', 'configuracion', 'salida_esperada', 'lease_token']) ok(!json.includes(palabra));
  });
  it('distingue casos pendientes de incorrectos', () => {
    const vista = detalleEntregaCodigo(entrega({ estado: 'procesando', porcentaje: null, resultados: [{ orden: 1, estado: 'correcto' }] }));
    equal(vista.porcentaje, null); equal(vista.casos[1].estado, null);
  });
  it('conserva código vacío y porcentaje cero', () => {
    const vista = detalleEntregaCodigo(entrega({ borrador: { lenguaje: 'cpp', codigo: '' }, porcentaje: 0 }));
    equal(vista.codigo, ''); equal(vista.porcentaje, 0);
  });
  it('tolera configuración ausente y entrega sin borrador', () => {
    const vista = detalleEntregaCodigo(entrega({ estado: 'requiere_revision', motivo: 'configuracion_invalida', configuracion: null, borrador: null, porcentaje: null }));
    deepStrictEqual(vista.casos, []); equal(vista.codigo, null); equal(vista.motivo, 'configuracion_invalida');
  });
});
