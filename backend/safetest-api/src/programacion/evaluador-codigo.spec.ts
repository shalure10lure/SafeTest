import { deepStrictEqual, strictEqual } from 'node:assert/strict';
import { validarConfiguracionCodigo } from './configuracion-codigo';
import { evaluarCasoCodigo, evaluarEntregaCodigo, normalizarSalidaCodigo, proyectarConfiguracionCodigoEstudiante } from './evaluador-codigo';

function configuracion() {
  return validarConfiguracionCodigo({
    lenguajes_permitidos: ['python3', 'cpp'],
    codigo_inicial: { python3: '# Solución\n' },
    casos: [
      { entrada: '5\n3', salida_esperada: '8', peso: 25, es_publico: true },
      { entrada: '-2\n6', salida_esperada: '4', peso: 25, es_publico: true },
      { entrada: 'oculto-entrada', salida_esperada: 'oculto-salida', peso: 50, es_publico: false },
    ],
  });
}
const exito = (salida: string) => ({ estado_id: 3, salida });
const fallo = (estado_id: number) => ({ estado_id, salida: '' });

describe('evaluador de código', () => {
  it('acepta LF y CRLF y un salto final', () => {
    strictEqual(normalizarSalidaCodigo('a\r\nb\r\n'), 'a\nb');
    strictEqual(evaluarCasoCodigo(configuracion().casos[0], exito('8\n')), 'correcto');
  });
  it('no ignora espacios, mayúsculas ni saltos extra', () => {
    const caso = configuracion().casos[0];
    for (const salida of [' 8', '8 ', '8\n\n', '08', '10']) {
      strictEqual(evaluarCasoCodigo(caso, exito(salida)), 'incorrecto');
    }
    strictEqual(evaluarCasoCodigo({ ...caso, salida_esperada: 'Par' }, exito('par')), 'incorrecto');
  });
  it('admite salida vacía cuando es esperada', () => {
    strictEqual(evaluarCasoCodigo({ ...configuracion().casos[0], salida_esperada: '' }, exito('')), 'correcto');
  });
  it('distingue tiempo, compilación y errores de ejecución', () => {
    const caso = configuracion().casos[0];
    strictEqual(evaluarCasoCodigo(caso, fallo(5)), 'tiempo_excedido');
    strictEqual(evaluarCasoCodigo(caso, fallo(6)), 'error_compilacion');
    for (const id of [7,8,9,10,11,12]) strictEqual(evaluarCasoCodigo(caso, fallo(id)), 'error_ejecucion');
  });
  it('no confunde errores del motor con errores del estudiante', () => {
    for (const id of [4,13,14,99]) strictEqual(evaluarCasoCodigo(configuracion().casos[0], fallo(id)), 'error_motor');
  });
  it('calcula puntaje parcial por pesos', () => {
    const resultado = evaluarEntregaCodigo(configuracion(), new Map([[1, exito('8')], [2, exito('4')], [3, exito('mal')]]));
    strictEqual(resultado.completa, true);
    strictEqual(resultado.porcentaje, 50);
  });
  it('calcula 100 cuando todo es correcto y 0 cuando todo es incorrecto', () => {
    strictEqual(evaluarEntregaCodigo(configuracion(), new Map([[1, exito('8')], [2, exito('4')], [3, exito('oculto-salida')]])).porcentaje, 100);
    strictEqual(evaluarEntregaCodigo(configuracion(), new Map([[1, fallo(6)], [2, fallo(6)], [3, fallo(6)]])).porcentaje, 0);
  });
  it('deja pendiente la nota si falta algún resultado', () => {
    const resultado = evaluarEntregaCodigo(configuracion(), new Map([[1, exito('8')], [2, fallo(2)]]));
    strictEqual(resultado.completa, false);
    strictEqual(resultado.porcentaje, null);
    deepStrictEqual(resultado.casos.map(caso => caso.estado), ['correcto', 'pendiente', 'pendiente']);
  });
  it('deja pendiente la nota si hay error de infraestructura', () => {
    const resultado = evaluarEntregaCodigo(configuracion(), new Map([[1, exito('8')], [2, exito('4')], [3, fallo(13)]]));
    strictEqual(resultado.completa, false);
    strictEqual(resultado.porcentaje, null);
  });
  it('expone solo los casos públicos y no filtra datos ocultos ni pesos', () => {
    const vista = proyectarConfiguracionCodigoEstudiante(configuracion());
    deepStrictEqual(vista.casos_publicos, [
      { orden: 1, entrada: '5\n3', salida_esperada: '8' },
      { orden: 2, entrada: '-2\n6', salida_esperada: '4' },
    ]);
    strictEqual(JSON.stringify(vista).includes('oculto'), false);
    strictEqual(JSON.stringify(vista).includes('peso'), false);
  });
});
