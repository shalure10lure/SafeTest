import { deepStrictEqual, strictEqual, throws } from 'node:assert/strict';
import { ErrorConfiguracionCodigo, validarConfiguracionCodigo } from './configuracion-codigo';

function configuracion() {
  return {
    lenguajes_permitidos: ['python3', 'cpp'],
    codigo_inicial: { python3: 'print(1)\n' },
    casos: [
      { entrada: '5\n3\n', salida_esperada: '8\n', peso: 40, es_publico: true },
      { entrada: '-2\n6\n', salida_esperada: '4\n', peso: 60, es_publico: false },
    ],
  };
}

function rechazar(valor: unknown) {
  throws(() => validarConfiguracionCodigo(valor), ErrorConfiguracionCodigo);
}

describe('validarConfiguracionCodigo', () => {
  it('acepta configuración válida y preserva saltos de línea', () => {
    const datos = configuracion();
    deepStrictEqual(validarConfiguracionCodigo(datos), datos);
  });
  it('admite código inicial ausente y entrada o salida vacía', () => {
    const datos = configuracion();
    datos.casos[0].entrada = '';
    datos.casos[0].salida_esperada = '';
    const salida = validarConfiguracionCodigo({ ...datos, codigo_inicial: undefined });
    deepStrictEqual(salida.codigo_inicial, {});
    strictEqual(salida.casos[0].entrada, '');
    strictEqual(salida.casos[0].salida_esperada, '');
  });
  it('rechaza configuración nula', () => rechazar(null));
  it('rechaza lenguajes no habilitados, repetidos o vacíos', () => {
    for (const lenguajes of [['java'], ['cpp', 'cpp'], []]) {
      rechazar({ ...configuracion(), lenguajes_permitidos: lenguajes });
    }
  });
  it('rechaza código inicial de un lenguaje no seleccionado', () => {
    rechazar({ ...configuracion(), lenguajes_permitidos: ['cpp'] });
  });
  it('rechaza pesos que no suman 100', () => {
    const datos = configuracion(); datos.casos[0].peso = 30; rechazar(datos);
  });
  it('rechaza pesos fraccionarios o negativos', () => {
    for (const peso of [-1, 0, 40.5, 101]) {
      const datos = configuracion(); datos.casos[0].peso = peso; rechazar(datos);
    }
  });
  it('exige al menos un caso público y un caso oculto', () => {
    const datos = configuracion(); datos.casos[1].es_publico = true; rechazar(datos);
    datos.casos[0].es_publico = false; datos.casos[1].es_publico = false; rechazar(datos);
  });
  it('rechaza entradas duplicadas', () => {
    const datos = configuracion(); datos.casos[1].entrada = datos.casos[0].entrada; rechazar(datos);
  });
  it('rechaza límites superados en bytes UTF-8', () => {
    const datos = configuracion(); datos.casos[0].entrada = 'á'.repeat(5001); rechazar(datos);
    rechazar({ ...configuracion(), codigo_inicial: { python3: 'á'.repeat(25001) } });
  });
  it('rechaza NUL y visibilidad enviada como texto', () => {
    const datos = configuracion(); datos.casos[0].entrada = '\0'; rechazar(datos);
    const otros = configuracion();
    rechazar({ ...otros, casos: [{ ...otros.casos[0], es_publico: 'false' }, otros.casos[1]] });
  });
  it('rechaza una cantidad inválida de casos', () => {
    rechazar({ ...configuracion(), casos: [] });
    const casos = Array.from({length: 11}, (_, i) => ({ entrada: String(i), salida_esperada: '', peso: 1, es_publico: i === 0 }));
    rechazar({ ...configuracion(), casos });
  });
});
