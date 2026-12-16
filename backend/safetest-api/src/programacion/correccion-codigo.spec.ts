import { deepStrictEqual, strictEqual, throws } from 'node:assert/strict';
import { clasificarResultadoNativo, porcentajeCodigo, prepararCorreccionCodigo } from './correccion-codigo';
import type { ConfiguracionCodigo } from './configuracion-codigo';
import type { ResultadoConsolaCodigo } from './onlinecompiler.service';

const config: ConfiguracionCodigo = { lenguajes_permitidos: ['python3'], codigo_inicial: {}, casos: [
  { entrada: '1', salida_esperada: '1', peso: 40, es_publico: true },
  { entrada: '2', salida_esperada: '2', peso: 60, es_publico: false },
] };
const salida: ResultadoConsolaCodigo = { compilador: 'python-3.14', estado: 'success', salida: '1\n', errores: '', codigo_salida: 0, tiempo_segundos: null, memoria_kb: null, truncado: false };
describe('Corrección de código nativa', () => {
  it('acepta LF y CRLF finales', () => {
    strictEqual(clasificarResultadoNativo(config.casos[0], salida), 'correcto');
    strictEqual(clasificarResultadoNativo(config.casos[0], { ...salida, salida: '1\r\n' }), 'correcto');
  });
  it('no ignora espacios o líneas adicionales', () => {
    for (const texto of ['1 ', '1\n\n', '2']) strictEqual(clasificarResultadoNativo(config.casos[0], { ...salida, salida: texto }), 'incorrecto');
  });
  it('no evalúa salidas truncadas o con reemplazos ambiguos', () => {
    strictEqual(clasificarResultadoNativo(config.casos[0], { ...salida, truncado: true }), null);
    strictEqual(clasificarResultadoNativo(config.casos[0], { ...salida, salida: '1\uFFFD' }), null);
  });
  it('distingue los errores documentados', () => {
    for (const [codigo_salida, esperado] of [[124, 'tiempo_excedido'], [137, 'limite_recursos'], [71, 'limite_recursos'], [153, 'limite_recursos'], [1, 'error_ejecucion'], [2, 'error_ejecucion'], [139, 'error_ejecucion']] as const) {
      strictEqual(clasificarResultadoNativo(config.casos[0], { ...salida, estado: 'error', codigo_salida }), esperado);
    }
  });
  it('deja errores desconocidos y estados incoherentes sin veredicto', () => {
    for (const codigo_salida of [0, 125, 126, 127, 255]) strictEqual(clasificarResultadoNativo(config.casos[0], { ...salida, estado: 'error', codigo_salida }), null);
  });
  it('calcula pesos únicamente cuando todos los casos tienen veredicto', () => {
    strictEqual(porcentajeCodigo(config, [{ orden: 1, estado: 'correcto' }]), null);
    strictEqual(porcentajeCodigo(config, [{ orden: 1, estado: 'correcto' }, { orden: 2, estado: 'incorrecto' }]), 40);
    strictEqual(porcentajeCodigo(config, [{ orden: 1, estado: 'correcto' }, { orden: 2, estado: 'correcto' }]), 100);
  });
  it('rechaza progreso desordenado o duplicado', () => {
    throws(() => prepararCorreccionCodigo(config, null, '1', [{ orden: 2, estado: 'correcto' }]));
    throws(() => prepararCorreccionCodigo(config, null, '1', [{ orden: 1, estado: 'correcto' }, { orden: 1, estado: 'correcto' }]));
  });
  it('valida el snapshot y admite una entrega vacía', () => {
    const datos = prepararCorreccionCodigo(config, null, '1.00', []);
    strictEqual(datos.borrador, null); deepStrictEqual(datos.resultados, []);
    throws(() => prepararCorreccionCodigo(config, { lenguaje: 'cpp', codigo: 'x' }, '1', []));
    throws(() => prepararCorreccionCodigo(config, null, '0', []));
  });
});
