import type { ResultadoCorreccionRespuesta } from '../ia/ai.types';
import { evidenciaEnMateriales, tokenizar } from '../ia/verificacion-evidencia';

/**
 * Corrección con IA basada en evidencias (evaluaciones grupales).
 *
 * El proveedor de IA es compartido y devuelve siempre el mismo esquema, así que
 * aquí se le pide, por convención, un elemento `criterio` en `errores` por cada
 * criterio de la rúbrica (nombre | puntos/máximo | estado | justificación, con
 * una cita literal en `ubicacion`). Después el sistema comprueba por su cuenta lo
 * que dijo el modelo: la cita debe existir en el documento, la colaboración no se
 * prueba con la portada y la nota total es la suma de los criterios. Lo que no se
 * pueda comprobar no suma puntos: queda «por verificar» para el docente.
 */

export const TIPO_CRITERIO = 'criterio';

export type EstadoEvidencia = 'encontrada' | 'ausente' | 'no_verificable';

export interface CriterioIa {
  nombre: string;
  puntos: number | null;
  maximo: number;
  estado: EstadoEvidencia;
  justificacion: string;
  cita: string | null;
}

export interface DetalleIa {
  criterios: CriterioIa[];
  advertencias: string[];
  /** Puntos de criterios que la IA no pudo comprobar y que decide el docente. */
  puntos_por_verificar: number;
  /** false cuando la IA no entregó el desglose por criterio. */
  desglose: boolean;
  huella_configuracion?: string;
}

export const REGLAS_EVIDENCIA = [
  'REGLAS DE EVIDENCIA (obligatorias):',
  '1. Evalúa cada criterio de la rúbrica por separado y no superes el máximo de cada uno. Si la rúbrica no define criterios con puntos, usa cuatro criterios de 25 puntos: cumplimiento de las instrucciones, claridad y organización, profundidad y fundamentación, conclusiones.',
  '2. Por cada criterio agrega en "errores" un elemento con tipo exactamente "criterio", cuya descripcion tenga el formato "Nombre del criterio | puntos/máximo | estado | justificación" y cuya ubicacion sea una cita textual breve (máximo 200 caracteres) copiada literalmente del documento. Estados permitidos: encontrada, ausente, no_verificable.',
  '3. "encontrada": hay evidencia concreta que puedes citar del documento. "ausente": lo que pide el criterio no aparece en el documento. "no_verificable": el documento no permite comprobarlo (deja la ubicacion vacía).',
  '4. No inventes evidencias ni citas. Si no puedes citar el documento, usa no_verificable.',
  '5. Los nombres de los integrantes en la portada o el encabezado NO prueban trabajo colaborativo. En criterios de colaboración o trabajo en equipo solo cuenta evidencia como un reparto explícito de secciones, un historial de revisiones o el REGISTRO DE ACTIVIDAD del equipo; sin eso usa no_verificable.',
  '6. puntaje_sugerido debe ser exactamente la suma de los puntos de los criterios, en escala 0 a 100.',
  '7. Los demás errores (fallas del documento) usan otro tipo, por ejemplo "ausencia" o "contenido", y deben describir lo que realmente contiene el documento.',
].join('\n');

/** Quita los escapes de Markdown (`\#`, `\*`, `\|`…) para que el modelo lea la rúbrica tal como se escribió. */
export function limpiarEscapesMarkdown(texto: string): string {
  return texto.replace(/\\([\\`*_{}[\]()#+\-.!|>~])/g, '$1');
}

export interface DatosColaboracion {
  /** Una fila por integrante, en un orden estable. */
  integrantes: { acciones: number; tareasAsignadas: number; tareasCompletadas: number; respuestas: number; subioDocumento: boolean }[];
}

/** Registro objetivo del sistema, sin nombres: «Integrante 1», «Integrante 2»… */
export function resumirColaboracion(datos: DatosColaboracion): string {
  const lineas = datos.integrantes.map(
    (i, n) =>
      `- Integrante ${n + 1}: ${i.acciones} acción(es) registrada(s); ${i.tareasAsignadas} tarea(s) asignada(s), ${i.tareasCompletadas} completada(s); ${i.respuestas} respuesta(s) guardada(s)${i.subioDocumento ? '; subió el documento entregado' : ''}.`,
  );
  return [
    'REGISTRO DE ACTIVIDAD DEL EQUIPO (datos del sistema; los estudiantes no pueden editarlos):',
    ...(lineas.length ? lineas : ['- Sin integrantes registrados.']),
  ].join('\n');
}

const COLABORACION = /colabor|trabajo\s+en\s+equipo|trabajo\s+grupal|particip|coordinaci|aporte/i;

export const esCriterioDeColaboracion = (nombre: string): boolean => COLABORACION.test(nombre);

const aNumero = (valor: string): number => Number(valor.replace(',', '.'));
const redondear2 = (valor: number): number => Math.round(valor * 100) / 100;

function leerEstado(texto: string): EstadoEvidencia {
  const t = texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[_\s]+/g, ' ')
    .trim();
  if (t.startsWith('encontr')) return 'encontrada';
  if (t.startsWith('ausent')) return 'ausente';
  return 'no_verificable';
}

/** Lee «Nombre | 4/5 | encontrada | justificación»; null si no tiene el formato pedido. */
export function leerCriterio(descripcion: string, ubicacion?: string): CriterioIa | null {
  const partes = descripcion.split('|').map((p) => p.trim());
  if (partes.length < 3) return null;
  const puntos = /(-?\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/.exec(partes[1]);
  if (!puntos) return null;
  const maximo = aNumero(puntos[2]);
  if (!Number.isFinite(maximo) || maximo <= 0 || !partes[0]) return null;
  const obtenidos = Math.min(Math.max(aNumero(puntos[1]), 0), maximo);

  return {
    nombre: partes[0],
    puntos: Number.isFinite(obtenidos) ? obtenidos : 0,
    maximo,
    estado: leerEstado(partes[2]),
    justificacion: partes.slice(3).join(' | ').trim(),
    cita: ubicacion?.trim() ? ubicacion.trim() : null,
  };
}

/** La «evidencia» son solo nombres de integrantes (portada), no trabajo. */
export function citaSoloNombres(cita: string, nombresIntegrantes: readonly string[]): boolean {
  const nombres = new Set(nombresIntegrantes.flatMap((n) => tokenizar(n)));
  const restantes = tokenizar(cita).filter((palabra) => !nombres.has(palabra));
  return restantes.length < 4;
}

export interface EntradaRefinado {
  resultado: Pick<ResultadoCorreccionRespuesta, 'puntaje_sugerido' | 'valoracion' | 'explicacion' | 'errores' | 'confianza'>;
  documento: string;
  actividad: string;
  nombresIntegrantes: readonly string[];
}

export interface PropuestaRefinada {
  puntaje: number;
  valoracion: string;
  explicacion: string;
  errores: { tipo: string; descripcion: string; ubicacion?: string }[];
  confianza: number | null;
  detalle: DetalleIa;
}

const ETIQUETA_ESTADO: Record<EstadoEvidencia, string> = {
  encontrada: 'Evidencia encontrada',
  ausente: 'Evidencia ausente',
  no_verificable: 'No verificable',
};

export const etiquetaEstado = (estado: EstadoEvidencia): string => ETIQUETA_ESTADO[estado];

/** Comprueba lo que dijo la IA y arma la propuesta final (siempre una propuesta, nunca una nota oficial). */
export function refinarPropuesta(entrada: EntradaRefinado): PropuestaRefinada {
  const { resultado, documento, actividad, nombresIntegrantes } = entrada;
  const advertencias: string[] = [];
  const errores = resultado.errores.filter((e) => e.tipo.trim().toLowerCase() !== TIPO_CRITERIO);
  const crudos = resultado.errores
    .filter((e) => e.tipo.trim().toLowerCase() === TIPO_CRITERIO)
    .map((e) => leerCriterio(e.descripcion, e.ubicacion));
  const leidos = crudos.filter((c): c is CriterioIa => c !== null);
  if (crudos.length > leidos.length) {
    advertencias.push('Algún criterio de la IA no tenía el formato pedido y se ignoró.');
  }

  let rebajados = false;
  const criterios = leidos.map((criterio): CriterioIa => {
    if (criterio.estado === 'ausente') {
      return { ...criterio, puntos: 0, justificacion: 'No se encontró evidencia para este criterio.' };
    }
    if (criterio.estado === 'no_verificable') {
      return {
        ...criterio,
        puntos: null,
        cita: null,
        justificacion: 'La evidencia no pudo verificarse; requiere revisión docente.',
      };
    }

    const colaboracion = esCriterioDeColaboracion(criterio.nombre);
    const materiales = colaboracion ? [{ texto: documento }, { texto: actividad }] : [{ texto: documento }];
    let motivo: string | null = null;
    if (!criterio.cita) motivo = 'la IA no citó evidencia del documento';
    else if (!evidenciaEnMateriales(criterio.cita, materiales)) motivo = 'la cita de la IA no aparece en el documento';
    else if (colaboracion && citaSoloNombres(criterio.cita, nombresIntegrantes)) {
      motivo = 'los nombres de la portada no prueban trabajo colaborativo';
    }
    if (!motivo) {
      return { ...criterio, justificacion: 'La cita se verificó en el material disponible.' };
    }

    rebajados = true;
    advertencias.push(`«${criterio.nombre}»: ${motivo}. No suma puntos hasta que lo verifiques.`);
    return {
      ...criterio,
      estado: 'no_verificable',
      puntos: null,
      cita: null,
      justificacion: `${motivo}. Requiere revisión docente.`,
    };
  });

  const desglose = criterios.length > 0;
  const sumaPuntos = criterios.reduce((suma, c) => suma + (c.puntos ?? 0), 0);
  const sumaMaximos = criterios.reduce((suma, c) => suma + c.maximo, 0);
  const porVerificar = redondear2(
    criterios.filter((c) => c.estado === 'no_verificable').reduce((suma, c) => suma + c.maximo, 0),
  );

  let puntaje = 0;
  if (desglose) {
    if (Math.abs(sumaMaximos - 100) > 0.01) {
      advertencias.push(`Los criterios suman ${redondear2(sumaMaximos)} puntos: la nota se llevó a escala 100.`);
    }
    puntaje = redondear2(Math.min(100, (sumaPuntos / sumaMaximos) * 100));
    if (porVerificar > 0) {
      const equivalente = redondear2((porVerificar / sumaMaximos) * 100);
      advertencias.push(`Hay criterios sin evidencia comprobable (hasta ${equivalente} puntos): decide tú si los verificas.`);
    }
  } else {
    advertencias.push('La IA no desglosó la nota por criterio: no se asignó puntaje automático; revisa el documento manualmente.');
  }

  let confianza = resultado.confianza;
  if (confianza !== null) {
    if (!desglose) confianza = Math.min(confianza, 0.5);
    else if (rebajados || porVerificar > 0) confianza = Math.min(confianza, 0.7);
  }

  const lineas = criterios.map((c) => {
    const puntos = c.puntos === null ? `sin puntaje (máx. ${c.maximo})` : `${c.puntos}/${c.maximo}`;
    const cita = c.cita ? ` Cita: «${c.cita}».` : '';
    return `• ${c.nombre} — ${puntos} — ${ETIQUETA_ESTADO[c.estado]}.${c.justificacion ? ` ${c.justificacion}` : ''}${cita}`;
  });
  const valoracion = desglose
    ? 'Propuesta calculada a partir de la evidencia verificable de cada criterio.'
    : 'No se pudo calcular una propuesta automática por criterio.';
  const explicacion = [
    desglose
      ? 'El puntaje se calcula solo con los criterios que tienen evidencia verificable; los demás no suman.'
      : 'Sin un desglose verificable, el puntaje automático es 0 y requiere revisión docente.',
    lineas.length ? `Evaluación por criterio:\n${lineas.join('\n')}` : '',
    advertencias.length ? `Advertencias:\n${advertencias.map((a) => `• ${a}`).join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  return {
    puntaje,
    valoracion,
    explicacion,
    errores,
    confianza,
    detalle: { criterios, advertencias, puntos_por_verificar: porVerificar, desglose },
  };
}
