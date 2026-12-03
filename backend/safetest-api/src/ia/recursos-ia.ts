import { BadRequestException } from '@nestjs/common';

import {
  validarFormula,
  validarTabla,
  type ContenidoTabla,
} from '../pregunta/recursos/validar-recursos';

/** Fórmula (LaTeX) o tabla que la IA propone junto con una pregunta. */
export type RecursoIa =
  | { tipo: 'formula'; contenido: string }
  | { tipo: 'tabla'; contenido: ContenidoTabla };

/** Máximo de recursos que se aceptan por pregunta generada. */
export const MAX_RECURSOS_IA = 3;

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Convierte lo que devuelve el modelo en recursos válidos. Todo lo que no
 * cumpla las mismas reglas del editor manual (500 caracteres por fórmula,
 * tablas de hasta 20×10) se descarta en silencio: la pregunta sigue siendo
 * válida sin ese recurso.
 *
 * Acepta tanto `{ tipo, contenido }` como la forma plana del esquema de
 * Gemini: `{ tipo: 'formula', latex }` y `{ tipo: 'tabla', encabezado, filas }`.
 */
export function leerRecursosIa(valor: unknown): RecursoIa[] {
  if (!Array.isArray(valor)) return [];

  const recursos: RecursoIa[] = [];

  for (const cruda of valor) {
    if (recursos.length >= MAX_RECURSOS_IA) break;
    if (!esObjeto(cruda)) continue;

    try {
      if (cruda.tipo === 'formula') {
        const latex = cruda.latex ?? cruda.contenido;
        recursos.push({ tipo: 'formula', contenido: validarFormula(latex) });
      } else if (cruda.tipo === 'tabla') {
        const contenido = esObjeto(cruda.contenido)
          ? cruda.contenido
          : { encabezado: cruda.encabezado, filas: cruda.filas };
        recursos.push({ tipo: 'tabla', contenido: validarTabla(contenido) });
      }
    } catch (error) {
      if (!(error instanceof BadRequestException)) throw error;
    }
  }

  return recursos;
}
