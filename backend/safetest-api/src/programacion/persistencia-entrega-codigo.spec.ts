import { deepStrictEqual, rejects, strictEqual } from 'node:assert/strict';
import type { EntityManager } from 'typeorm';
import type { RespuestaInciso } from '../respuestainciso/entity/respuestainciso.entity';
import { EntregaCodigo } from './entity/entrega-codigo.entity';
import { EjercicioCodigo } from './entity/ejercicio-codigo.entity';
import { CasoPruebaCodigo } from './entity/caso-prueba-codigo.entity';
import { registrarEntregaCodigo } from './persistencia-entrega-codigo';

const clave = { estudiante_id: 1, examen_id: 2, pregunta_id: 3, letra: 'a' };
function respuesta(codigo = 'print(1)') {
  return { ...clave, borrador_codigo: { lenguaje: 'python3', codigo } } as RespuestaInciso;
}
function preparar() {
  const filas: Record<string, unknown>[] = [];
  const casos = [
    { orden: 1, entrada: '1', salida_esperada: '1', peso: 40, es_publico: true },
    { orden: 2, entrada: '2', salida_esperada: '2', peso: 60, es_publico: false },
  ];
  let lectura = 0;
  let valores: Record<string, unknown> = {};
  const qb = {
    insert: () => qb,
    into: (entidad: unknown) => { strictEqual(entidad, EntregaCodigo); return qb; },
    values: (datos: Record<string, unknown>) => { valores = datos; return qb; },
    orIgnore: () => qb,
    execute: async () => { if (!filas.length) filas.push(valores); },
  };
  const estado = { faltaEjercicio: false, fallaDb: false };
  const manager = {
    queryRunner: { isTransactionActive: true },
    findOneBy: async (entidad: unknown, filtro: unknown) => {
      if (entidad === EntregaCodigo) { deepStrictEqual(filtro, clave); return filas[0] ?? null; }
      strictEqual(entidad, EjercicioCodigo);
      deepStrictEqual(filtro, { pregunta_id: 3, letra: 'a' }); lectura++;
      if (estado.fallaDb) throw new Error('db no disponible');
      return estado.faltaEjercicio ? null : { ejercicio_id: 8, lenguajes_permitidos: ['python3'], codigo_inicial: {} };
    },
    getRepository: (entidad: unknown) => {
      if (entidad === EntregaCodigo) return { createQueryBuilder: () => qb };
      strictEqual(entidad, CasoPruebaCodigo);
      return { find: async (filtro: unknown) => {
        deepStrictEqual(filtro, { where: { ejercicio_id: 8 }, order: { orden: 'ASC' } });
        return casos;
      } };
    },
  };
  return { filas, manager, em: manager as unknown as EntityManager, estado, lecturas: () => lectura };
}

describe('persistencia de entregas de programación', () => {
  it('registra una instantánea completa con la clave de la respuesta', async () => {
    const { em, filas } = preparar();
    await registrarEntregaCodigo(em, respuesta(), '1');
    strictEqual(filas.length, 1);
    const fila = filas[0];
    for (const [campo, valor] of Object.entries(clave)) strictEqual(fila[campo], valor);
    deepStrictEqual(fila.borrador, { lenguaje: 'python3', codigo: 'print(1)' });
    strictEqual(fila.estado, 'pendiente');
    strictEqual((fila.configuracion as { casos: unknown[] }).casos.length, 2);
  });
  it('no sobrescribe una entrega existente ni vuelve a consultar los casos', async () => {
    const { em, filas, lecturas } = preparar();
    await registrarEntregaCodigo(em, respuesta(), '1');
    await registrarEntregaCodigo(em, respuesta('print(2)'), '2');
    strictEqual(filas.length, 1); strictEqual(lecturas(), 1);
    deepStrictEqual(filas[0].borrador, { lenguaje: 'python3', codigo: 'print(1)' });
    strictEqual(filas[0].puntaje_max, '1');
  });
  it('rechaza guardar fuera de una transacción', async () => {
    const { em, manager, filas } = preparar(); manager.queryRunner.isTransactionActive = false;
    await rejects(registrarEntregaCodigo(em, respuesta(), '1'), /transacción activa/);
    strictEqual(filas.length, 0);
  });
  it('conserva una entrega para revisión si falta el ejercicio', async () => {
    const { em, estado, filas } = preparar(); estado.faltaEjercicio = true;
    await registrarEntregaCodigo(em, respuesta(), '1');
    strictEqual(filas[0].estado, 'requiere_revision'); strictEqual(filas[0].motivo, 'configuracion_invalida');
    deepStrictEqual(filas[0].borrador, { lenguaje: 'python3', codigo: 'print(1)' });
  });
  it('propaga fallas de base de datos para revertir la transacción', async () => {
    const { em, estado, filas } = preparar(); estado.fallaDb = true;
    await rejects(registrarEntregaCodigo(em, respuesta(), '1'), /db no disponible/);
    strictEqual(filas.length, 0);
  });
});
