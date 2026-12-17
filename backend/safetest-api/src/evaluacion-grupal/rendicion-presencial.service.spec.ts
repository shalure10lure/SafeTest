import { BadRequestException } from '@nestjs/common';

import {
  sanitizarSnapshotEstudiante,
  validarContenidoRespuesta,
} from './rendicion-presencial.service';

describe('rendición presencial para estudiantes', () => {
  it('solo expone enunciados, opciones visibles y recursos sin claves de solución', () => {
    const snapshot = sanitizarSnapshotEstudiante({
      enunciado: 'Resuelve',
      explicacion: 'La clave privada',
      opciones_correctas: [2],
      solucion: { valor_correcto: 42, rubrica: 'Secreto' },
      modelos: [{ variables: ['clave interna'], formulas: [{ expresion: 'respuesta' }] }],
      recursos: [{
        tipo: 'formula',
        contenido: '\\lim_{x\\to\\infty} \\frac{1}{x}',
        mime_type: null,
        nombre_original: null,
        datos_base64: null,
      }],
      incisos: [{
        letra: 'a',
        enunciado: 'Elige',
        tipo_respuesta: 'opcion_unica',
        puntaje_max: 2,
        opciones: [
          { nro_opcion: 1, texto: 'Visible' },
          { nro_opcion: 2, texto: 'También visible' },
        ],
        opciones_correctas: [2],
        respuestas_aceptadas: ['secreto'],
        solucion: { valor_correcto: 42 },
      }],
    });

    expect(snapshot).toMatchObject({
      enunciado: 'Resuelve',
      incisos: [{
        letra: 'a',
        opciones: [{ nro_opcion: 1, texto: 'Visible' }, { nro_opcion: 2, texto: 'También visible' }],
      }],
      recursos: [{
        tipo: 'formula',
        contenido: '\\lim_{x\\to\\infty} \\frac{1}{x}',
        mime_type: null,
        nombre_original: null,
      }],
    });
    expect(JSON.stringify(snapshot)).not.toMatch(/explicacion|correctas|valor_correcto|respuestas_aceptadas|modelos|secreto/i);
  });

  it('rechaza respuestas con incisos no asignados y datos de corrección extra', () => {
    const incisos = [{
      letra: 'a',
      tipo_respuesta: 'opcion_unica',
      opciones: [{ nro_opcion: 1, texto: 'A' }],
    }];

    expect(() => validarContenidoRespuesta(
      { z: { texto: 'fuera de asignación' } },
      incisos,
    )).toThrow(BadRequestException);
    expect(() => validarContenidoRespuesta(
      { a: { seleccionadas: [1], puntaje_obtenido: 2 } },
      incisos,
    )).toThrow(BadRequestException);
  });
});
