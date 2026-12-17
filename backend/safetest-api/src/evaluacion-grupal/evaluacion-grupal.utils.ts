import type { ModalidadGrupal } from './entity/evaluacion-grupal.entity';

/**
 * Reglas puras de las evaluaciones grupales. No tocan la base ni Nest, por lo
 * que se prueban sin infraestructura.
 */

export interface VentanaEvaluacion {
  estado: string;
  disponible_desde: Date | null;
  disponible_hasta: Date | null;
}

export type EstadoVentana = 'borrador' | 'proxima' | 'abierta' | 'cerrada';

export function estadoVentana(
  evaluacion: VentanaEvaluacion,
  ahora: Date = new Date(),
): EstadoVentana {
  if (evaluacion.estado !== 'publicada') return 'borrador';
  if (evaluacion.disponible_desde && ahora < evaluacion.disponible_desde) return 'proxima';
  if (evaluacion.disponible_hasta && ahora > evaluacion.disponible_hasta) return 'cerrada';
  return 'abierta';
}

const redondear2 = (valor: number): number => Math.round(valor * 100) / 100;

/** Convierte un numeric de Postgres (string) en número, o null. */
export function aNumero(valor: string | number | null | undefined): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

export function configuracionCalificacion(
  modalidad: ModalidadGrupal,
  evaluacionPares: boolean,
  ponderacionGrupal: number,
): { evaluacion_pares: boolean; ponderacion_grupal: number } {
  if (modalidad === 'documento') {
    return { evaluacion_pares: false, ponderacion_grupal: 100 };
  }

  return {
    evaluacion_pares: evaluacionPares,
    ponderacion_grupal: ponderacionGrupal,
  };
}

/**
 * Los proyectos de documento usan solo la nota del equipo; las demás
 * modalidades requieren ambas notas y aplican la ponderación configurada.
 */
export function calcularNotaFinal(
  notaGrupal: number | null,
  notaIndividual: number | null,
  ponderacionGrupal: number,
  modalidad: ModalidadGrupal,
): number | null {
  if (modalidad === 'documento') {
    return notaGrupal === null ? null : redondear2(notaGrupal);
  }
  const peso = Math.min(100, Math.max(0, ponderacionGrupal)) / 100;
  // Un componente con peso cero no se exige (una nota 0 sí cuenta como nota).
  if (peso === 1) return notaGrupal === null ? null : redondear2(notaGrupal);
  if (peso === 0) return notaIndividual === null ? null : redondear2(notaIndividual);
  if (notaGrupal === null || notaIndividual === null) return null;
  return redondear2(notaGrupal * peso + notaIndividual * (1 - peso));
}

/** Promedio simple redondeado a 2 decimales; null si no hay valores. */
export function promedio(valores: number[]): number | null {
  if (valores.length === 0) return null;
  return redondear2(valores.reduce((suma, valor) => suma + valor, 0) / valores.length);
}

/** Mezcla Fisher-Yates con generador inyectable (determinista en pruebas). */
export function mezclar<T>(lista: readonly T[], azar: () => number = Math.random): T[] {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(azar() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * Reparte `total` estudiantes en equipos de como mucho `maximo`, lo más
 * parejos posible (nunca queda un equipo de 1 si se puede evitar).
 * Ej.: 10 estudiantes con máximo 3 -> [3, 3, 2, 2].
 */
export function tamanosDeEquipos(total: number, maximo: number): number[] {
  if (total <= 0 || maximo <= 0) return [];
  const cantidad = Math.ceil(total / maximo);
  const base = Math.floor(total / cantidad);
  const resto = total % cantidad;
  return Array.from({ length: cantidad }, (_, i) => (i < resto ? base + 1 : base));
}

/** Recorta al máximo la cantidad de caracteres que entiende la IA. */
export function recortarTexto(texto: string, maximo: number): { texto: string; recortado: boolean } {
  if (texto.length <= maximo) return { texto, recortado: false };
  return { texto: texto.slice(0, maximo), recortado: true };
}

/** Nombre sugerido para los equipos creados automáticamente. */
export function nombreEquipo(numero: number): string {
  return `Equipo ${String(numero).padStart(2, '0')}`;
}

/** Primer número libre para «Equipo NN», dado lo que ya existe. */
export function siguienteNumeroEquipo(nombresExistentes: readonly string[]): number {
  const usados = new Set(nombresExistentes);
  let numero = 1;
  while (usados.has(nombreEquipo(numero))) numero += 1;
  return numero;
}

const FORMATO_FECHA = new Intl.DateTimeFormat('es-BO', {
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'America/La_Paz',
});

export interface CamposVisibles {
  titulo: string;
  descripcion: string | null;
  instrucciones: string | null;
  rubrica: string | null;
  ver_otros_equipos: boolean;
  ponderacion_grupal: number;
  evaluacion_pares: boolean;
  disponible_desde: Date | null;
  disponible_hasta: Date | null;
}

const mismaFecha = (a: Date | null, b: Date | null): boolean => (a?.getTime() ?? null) === (b?.getTime() ?? null);

/**
 * Frases claras, en lenguaje de estudiante, de lo que cambió entre dos
 * versiones de una evaluación. Sirven para avisarles cuando el docente edita
 * una evaluación ya publicada.
 */
export function describirCambios(antes: CamposVisibles, despues: CamposVisibles): string[] {
  const frases: string[] = [];
  if (antes.titulo !== despues.titulo) frases.push(`Cambió el título a «${despues.titulo}».`);
  if ((antes.descripcion ?? '') !== (despues.descripcion ?? '')) frases.push('Se actualizó la descripción.');
  if ((antes.instrucciones ?? '') !== (despues.instrucciones ?? '')) frases.push('Se actualizaron las instrucciones.');
  if ((antes.rubrica ?? '') !== (despues.rubrica ?? '')) frases.push('Se actualizó la rúbrica de evaluación.');
  if (antes.ver_otros_equipos !== despues.ver_otros_equipos) {
    frases.push(
      despues.ver_otros_equipos
        ? 'Ahora podrás ver la composición de los demás equipos.'
        : 'La composición de los demás equipos dejó de estar visible.',
    );
  }
  if (!mismaFecha(antes.disponible_desde, despues.disponible_desde)) {
    frases.push(
      despues.disponible_desde
        ? `Nueva fecha de inicio: ${FORMATO_FECHA.format(despues.disponible_desde)}.`
        : 'Se quitó la fecha de inicio.',
    );
  }
  if (!mismaFecha(antes.disponible_hasta, despues.disponible_hasta)) {
    frases.push(
      despues.disponible_hasta
        ? `Nueva fecha límite: ${FORMATO_FECHA.format(despues.disponible_hasta)}.`
        : 'Se quitó la fecha límite.',
    );
  }
  if (antes.ponderacion_grupal !== despues.ponderacion_grupal) {
    frases.push(
      `Cambió el peso de las notas: ${despues.ponderacion_grupal}% equipo y ${100 - despues.ponderacion_grupal}% individual.`,
    );
  }
  if (antes.evaluacion_pares !== despues.evaluacion_pares) {
    frases.push(
      despues.evaluacion_pares ? 'Ahora se pide autoevaluación y valoración del equipo.' : 'Ya no se pide la valoración del equipo.',
    );
  }
  return frases;
}

/**
 * multer/busboy decodifica los nombres de archivo multipart como latin1, así que
 * «ANÁLISIS» llega como «ANÃ\u0081LISIS». Si el texto cabe entero en latin1 y, leído como
 * UTF-8, es válido, se recupera el nombre original. Un nombre ya correcto (con «Á»/«Ñ»)
 * no es UTF-8 válido al reinterpretarlo, por lo que nunca se decodifica dos veces.
 */
export function corregirNombreArchivo<T extends string | null | undefined>(nombre: T): T {
  if (!nombre) return nombre;
  if (/[^\u0000-\u00ff]/.test(nombre) || !/[\u0080-\u00ff]/.test(nombre)) return nombre;
  const decodificado = Buffer.from(nombre, 'latin1').toString('utf8');
  return (decodificado.includes('\uFFFD') ? nombre : decodificado) as T;
}

const ETIQUETA_TITULO = /^\s*t[ií]tulo\s*[:\-–]\s*/i;
const ETIQUETA_DESCRIPCION = /^\s*descripci[oó]n\s*[:\-–]\s*/i;
const TITULO_Y_DESCRIPCION = /^\s*t[ií]tulo\s*[:\-–]\s*([\s\S]*?)\s*(?:\r?\n|\s)\s*descripci[oó]n\s*[:\-–]\s*([\s\S]*)$/i;

/**
 * Título y descripción de una tarea del equipo. Si el texto trae las etiquetas
 * «Título:» y «Descripción:» pegadas en un solo campo, se separan; nunca se guardan
 * las etiquetas dentro del título. Un título con varias líneas pasa su resto a la descripción.
 */
export function separarTituloDescripcion(
  titulo: string,
  descripcion?: string | null,
): { titulo: string; descripcion: string | null } {
  let t = titulo.trim();
  let d = descripcion?.trim() || null;

  const mezcla = TITULO_Y_DESCRIPCION.exec(t);
  if (mezcla) {
    t = mezcla[1].trim();
    d = mezcla[2].trim() || d;
  } else {
    t = t.replace(ETIQUETA_TITULO, '').trim();
    const [primera, ...resto] = t.split(/\r?\n/);
    const sobrante = resto.join('\n').trim();
    if (sobrante) {
      t = primera.trim();
      d = d ? `${sobrante}\n${d}` : sobrante;
    }
  }

  if (d) d = d.replace(ETIQUETA_DESCRIPCION, '').trim() || null;
  return { titulo: t, descripcion: d };
}
