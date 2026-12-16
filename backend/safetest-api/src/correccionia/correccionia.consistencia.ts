import type {
  AnalisisFotoCorreccion,
  CriterioCorreccionIa,
  ErrorCorreccionRespuesta,
} from '../ia/ai.types';
import { PESO_PROCEDIMIENTO } from '../reglacorreccion/correccion-puntaje';

// ─────────────────────────────────────────────────────────────────────────────
// Consistencia numérica de las propuestas de corrección con IA.
//
// La IA es buena LEYENDO una foto, pero no es confiable para decidir si dos
// números son iguales: puede afirmar que "1.5 coincide con el criterio" cuando
// el valor correcto es 0.5, o dar por buena una respuesta de 2 cuando la foto
// termina en 3. Aquí esas comparaciones las hace el código:
//   · respuesta escrita (o, si está vacía, el número leído en la foto)
//   · número final que la IA lee en la foto
//   · valor correcto que definió el docente
// ─────────────────────────────────────────────────────────────────────────────

/** Parte del resultado de la IA que esta validación puede corregir. */
export interface ResultadoAjustable {
  puntaje_sugerido: number;
  valoracion: string;
  explicacion: string;
  errores: ErrorCorreccionRespuesta[];
  confianza: number | null;
  analisis_foto?: AnalisisFotoCorreccion | null;
}

/** Datos del inciso que se necesitan para comparar. */
export interface EntradaConsistencia {
  tipo_respuesta: string;
  respuesta_estudiante: string;
  criterio: CriterioCorreccionIa;
  puntaje_max: number;
  con_fotos: boolean;
}

/** Tolerancia relativa por defecto (0,5 %) cuando el docente no definió una. */
const TOLERANCIA_RELATIVA_DEFECTO = 0.005;
/** Confianza máxima cuando el sistema tuvo que corregir a la IA. */
const CONFIANZA_MAXIMA_AJUSTADA = 0.6;

/**
 * Convierte un texto en número: acepta coma decimal ("0,5"), signo y
 * fracciones simples ("1/6"). Devuelve null si no es un número puro.
 */
export function leerNumero(texto: string): number | null {
  const limpio = texto.trim().replace(/\s+/g, '').replace(',', '.');
  if (limpio.length === 0) return null;

  const fraccion = /^([-+]?\d+(?:\.\d+)?)\/([-+]?\d+(?:\.\d+)?)$/.exec(limpio);
  if (fraccion) {
    const divisor = Number(fraccion[2]);
    return divisor === 0 ? null : Number(fraccion[1]) / divisor;
  }

  if (!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(limpio)) return null;
  const numero = Number(limpio);
  return Number.isFinite(numero) ? numero : null;
}

/** ¿Los dos números son iguales dentro de la tolerancia? */
export function numerosCoinciden(
  a: number,
  b: number,
  tolerancia?: number,
): boolean {
  const margen =
    tolerancia !== undefined && tolerancia >= 0
      ? tolerancia
      : Math.max(1e-6, Math.abs(b) * TOLERANCIA_RELATIVA_DEFECTO);
  return Math.abs(a - b) <= margen + 1e-12;
}

const dos = (n: number) => Math.round(n * 100) / 100;
const mostrar = (n: number) => String(Math.round(n * 1e6) / 1e6);

/**
 * Corrige la propuesta de la IA cuando contradice la comparación numérica.
 * Solo actúa en incisos numéricos con valor correcto; en el resto devuelve el
 * resultado tal cual.
 */
export function aplicarConsistenciaNumerica<T extends ResultadoAjustable>(
  resultado: T,
  entrada: EntradaConsistencia,
): T {
  const valor = entrada.criterio.valor_correcto;
  if (
    entrada.tipo_respuesta !== 'numerica' ||
    typeof valor !== 'number' ||
    !Number.isFinite(valor)
  ) {
    return resultado;
  }

  const tolerancia = entrada.criterio.tolerancia;
  const textoEscrito = entrada.respuesta_estudiante.trim();
  const escrito = leerNumero(textoEscrito);
  const foto =
    entrada.con_fotos &&
    typeof resultado.analisis_foto?.resultado_foto === 'number' &&
    Number.isFinite(resultado.analisis_foto.resultado_foto)
      ? resultado.analisis_foto.resultado_foto
      : null;

  // Respuesta escrita no numérica ("2 cm", texto libre): no se juzga aquí.
  if (textoEscrito.length > 0 && escrito === null) return resultado;

  // Si no escribió nada, su respuesta es lo que se lee en la foto.
  const efectiva = escrito ?? foto;
  if (efectiva === null) return resultado;

  const errores = [...resultado.errores];
  const analisis = resultado.analisis_foto
    ? { ...resultado.analisis_foto }
    : resultado.analisis_foto;
  let puntaje = Math.min(Math.max(resultado.puntaje_sugerido, 0), entrada.puntaje_max);
  let valoracion = resultado.valoracion;
  let explicacion = resultado.explicacion;
  let ajustado = false;

  // 1) Lo escrito frente a lo que hay en la foto.
  if (analisis && entrada.con_fotos) {
    if (escrito !== null && foto !== null) {
      const igual = numerosCoinciden(escrito, foto, tolerancia);
      const nueva = igual ? 'coincide' : 'no_coincide';
      if (analisis.coincidencia !== nueva) ajustado = true;
      analisis.coincidencia = nueva;
    } else if (escrito === null && foto !== null) {
      analisis.coincidencia = 'solo_foto';
    }
  }

  const respuestaCorrecta = numerosCoinciden(efectiva, valor, tolerancia);
  const fuente =
    escrito === null ? ' (tomada de la foto, porque no escribió respuesta)' : '';

  if (!respuestaCorrecta) {
    // 2) La respuesta no coincide con el valor correcto: no puede sumar puntos.
    if (puntaje !== 0) ajustado = true;
    puntaje = 0;
    valoracion = 'Respuesta incorrecta';
    explicacion = `El valor correcto es ${mostrar(valor)} y la respuesta del estudiante${fuente} es ${mostrar(efectiva)}, que no coincide. ${resultado.explicacion}`.trim();
    errores.unshift({
      tipo: 'resultado_incorrecto',
      descripcion: `El resultado ${mostrar(efectiva)} no coincide con el valor correcto ${mostrar(valor)}.`,
    });
    if (analisis && analisis.procedimiento === 'correcto' && foto !== null) {
      analisis.procedimiento = 'incorrecto';
    }
  } else if (entrada.con_fotos) {
    // 3) Respuesta correcta: se revisa que el procedimiento sea coherente.
    const tope = dos(entrada.puntaje_max * (1 - PESO_PROCEDIMIENTO));

    if (foto !== null && !numerosCoinciden(foto, valor, tolerancia)) {
      if (puntaje > tope) ajustado = true;
      puntaje = Math.min(puntaje, tope);
      valoracion = 'Respuesta correcta, pero el procedimiento no es coherente';
      explicacion = `La respuesta${fuente} es ${mostrar(efectiva)} y coincide con el valor correcto, pero el procedimiento de la foto termina en ${mostrar(foto)}. Sin un procedimiento coherente solo corresponde la parte de la respuesta. ${resultado.explicacion}`.trim();
      errores.unshift({
        tipo: 'procedimiento_incoherente',
        descripcion: `La foto termina en ${mostrar(foto)}, pero la respuesta y el valor correcto son ${mostrar(valor)}.`,
      });
      if (analisis && analisis.procedimiento === 'correcto') {
        analisis.procedimiento = 'incorrecto';
      }
    } else if (foto === null && analisis?.coincidencia === 'ilegible') {
      if (puntaje > tope) ajustado = true;
      puntaje = Math.min(puntaje, tope);
      errores.unshift({
        tipo: 'foto_ilegible',
        descripcion:
          'No se pudo leer la foto del procedimiento. Pide al estudiante una foto más nítida o revisa el procedimiento manualmente.',
      });
    } else if (analisis?.procedimiento === 'incorrecto' && puntaje > tope) {
      puntaje = tope;
      ajustado = true;
    }
  }

  return {
    ...resultado,
    puntaje_sugerido: dos(puntaje),
    valoracion,
    explicacion,
    errores,
    confianza:
      ajustado && resultado.confianza !== null
        ? Math.min(resultado.confianza, CONFIANZA_MAXIMA_AJUSTADA)
        : resultado.confianza,
    analisis_foto: analisis,
  };
}
