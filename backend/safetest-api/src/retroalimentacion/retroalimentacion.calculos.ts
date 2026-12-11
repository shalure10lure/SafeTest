import type {
  EntradaRetroalimentacion,
  EstadoInciso,
  IncisoCalculo,
  IncisoRetroalimentacion,
  NivelDesempeno,
  RetroalimentacionCalculada,
  TemaRetroalimentacion,
} from './retroalimentacion.types';

const CENTIMOS = 100;

/** Redondeo a dos decimales sin arrastrar ruido de punto flotante. */
function redondear2(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  const resultado = Math.round((valor + Number.EPSILON) * CENTIMOS) / CENTIMOS;
  return Object.is(resultado, -0) ? 0 : resultado;
}

function numeroSeguro(valor: unknown): number {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero > 0 ? numero : 0;
}

/**
 * Porcentaje (0-100) de un puntaje sobre su máximo. Devuelve `null` cuando no
 * hay un máximo válido, para no inventar un desempeño que no se puede medir.
 */
export function calcularPorcentaje(
  obtenido: number,
  maximo: number,
): number | null {
  if (
    !Number.isFinite(obtenido) ||
    !Number.isFinite(maximo) ||
    maximo <= 0
  ) {
    return null;
  }

  const porcentaje = (obtenido / maximo) * 100;
  return redondear2(Math.min(100, Math.max(0, porcentaje)));
}

/** Bandas de desempeño por tema: fortaleza ≥ 70, en proceso 50–69, dificultad < 50. */
export function clasificarNivel(
  porcentaje: number | null,
): NivelDesempeno | null {
  if (porcentaje === null || !Number.isFinite(porcentaje)) return null;
  if (porcentaje >= 70) return 'fortaleza';
  if (porcentaje >= 50) return 'en_proceso';
  return 'dificultad';
}

export function etiquetaNivel(nivel: NivelDesempeno | null): string {
  if (nivel === 'fortaleza') return 'Fortaleza';
  if (nivel === 'en_proceso') return 'En proceso';
  if (nivel === 'dificultad') return 'Por reforzar';
  return 'Sin datos';
}

/**
 * Estado de un inciso con su puntaje en la escala del banco.
 * Una respuesta vacía nunca cuenta como intento, aunque el puntaje sea 0.
 */
export function estadoInciso(
  puntajeObtenido: number,
  puntajeMaximo: number,
  tieneRespuesta: boolean,
): EstadoInciso {
  if (!tieneRespuesta) return 'sin_respuesta';
  if (!Number.isFinite(puntajeMaximo) || puntajeMaximo <= 0) {
    return 'incorrecto';
  }
  if (!Number.isFinite(puntajeObtenido) || puntajeObtenido <= 0) {
    return 'incorrecto';
  }
  if (puntajeObtenido >= puntajeMaximo - 0.005) return 'correcto';
  return 'parcial';
}

/** Texto de estudio sugerido según la banda del tema. */
export function recomendacionTema(
  nombreTema: string,
  nivel: NivelDesempeno | null,
): string {
  if (nivel === 'fortaleza') {
    return `Dominaste «${nombreTema}». Mantén la práctica con ejercicios de mayor dificultad.`;
  }
  if (nivel === 'en_proceso') {
    return `Vas por buen camino en «${nombreTema}». Repasa los errores y practica los casos donde perdiste puntos.`;
  }
  if (nivel === 'dificultad') {
    return `Refuerza «${nombreTema}»: vuelve a los conceptos base, revisa ejemplos resueltos y practica ejercicios similares.`;
  }
  return `No hay puntajes suficientes para evaluar «${nombreTema}».`;
}

interface GrupoTema {
  tema_id: number;
  nombre_tema: string;
  preguntas: number;
  puntaje_max: number;
  puntaje_obtenido: number;
}

function agruparTemas(
  preguntas: EntradaRetroalimentacion['preguntas'],
): TemaRetroalimentacion[] {
  const grupos = new Map<number, GrupoTema>();

  for (const pregunta of preguntas) {
    const grupo = grupos.get(pregunta.tema_id) ?? {
      tema_id: pregunta.tema_id,
      nombre_tema: pregunta.nombre_tema,
      preguntas: 0,
      puntaje_max: 0,
      puntaje_obtenido: 0,
    };

    grupo.preguntas += 1;
    grupo.puntaje_max += numeroSeguro(pregunta.puntaje_max);
    grupo.puntaje_obtenido += Math.max(0, Number(pregunta.puntaje_obtenido) || 0);
    grupos.set(pregunta.tema_id, grupo);
  }

  return [...grupos.values()].map((grupo) => {
    const porcentaje = calcularPorcentaje(
      grupo.puntaje_obtenido,
      grupo.puntaje_max,
    );
    const nivel = clasificarNivel(porcentaje);

    return {
      tema_id: grupo.tema_id,
      nombre_tema: grupo.nombre_tema,
      preguntas: grupo.preguntas,
      puntaje_max: redondear2(grupo.puntaje_max),
      puntaje_obtenido: redondear2(grupo.puntaje_obtenido),
      porcentaje,
      nivel,
      etiqueta: etiquetaNivel(nivel),
      recomendacion: recomendacionTema(grupo.nombre_tema, nivel),
    };
  });
}

function contarEstados(incisos: IncisoRetroalimentacion[]) {
  return incisos.reduce(
    (conteo, inciso) => {
      if (inciso.estado === 'correcto') conteo.correctos += 1;
      if (inciso.estado === 'parcial') conteo.parciales += 1;
      if (inciso.estado === 'incorrecto') conteo.incorrectos += 1;
      if (inciso.estado === 'sin_respuesta') conteo.sinRespuesta += 1;
      return conteo;
    },
    { correctos: 0, parciales: 0, incorrectos: 0, sinRespuesta: 0 },
  );
}

function construirRecomendaciones(
  temas: TemaRetroalimentacion[],
  fortalezas: TemaRetroalimentacion[],
  aReforzar: TemaRetroalimentacion[],
  aConsolidar: TemaRetroalimentacion[],
  incisos: IncisoRetroalimentacion[],
): string[] {
  const recomendaciones: string[] = [];

  for (const tema of aReforzar) {
    recomendaciones.push(
      `Refuerza «${tema.nombre_tema}»: dedica una sesión de estudio a los conceptos base y resuelve ejercicios similares a los del examen.`,
    );
  }

  for (const tema of aConsolidar) {
    recomendaciones.push(
      `Consolida «${tema.nombre_tema}»: repasa los incisos donde perdiste puntos y practica los casos límite.`,
    );
  }

  const errores = incisos.filter((inciso) => inciso.estado !== 'correcto');

  if (errores.length > 0) {
    recomendaciones.push(
      'Revisa la explicación de cada inciso marcado como error o respuesta parcial antes de tu próxima evaluación.',
    );
  } else if (incisos.length > 0) {
    recomendaciones.push(
      'Respondiste correctamente todos los incisos. Mantén el ritmo y practica con preguntas de mayor dificultad.',
    );
  }

  for (const tema of fortalezas.slice(0, 2)) {
    recomendaciones.push(
      `Mantén tu buen desempeño en «${tema.nombre_tema}» y ayúdate de ejercicios de refuerzo para no perder el nivel.`,
    );
  }

  if (recomendaciones.length === 0) {
    recomendaciones.push(
      'No hay temas evaluados con puntaje suficiente para generar recomendaciones.',
    );
  }

  return recomendaciones.slice(0, 8);
}

/**
 * Construye la retroalimentación completa a partir de datos ya cargados.
 *
 * Es una función pura: no consulta la base de datos ni conoce al estudiante.
 * La decisión de incluir `explicacion` y `respuesta_correcta` se toma antes,
 * al cargar las soluciones solo si el docente las autorizó.
 */
export function construirRetroalimentacion(
  entrada: EntradaRetroalimentacion,
): RetroalimentacionCalculada {
  const temas = agruparTemas(entrada.preguntas);

  const incisos: IncisoRetroalimentacion[] = entrada.incisos.map((inciso) => ({
    ...inciso,
    porcentaje: calcularPorcentaje(
      inciso.puntaje_obtenido,
      inciso.puntaje_max,
    ),
  }));

  const fortalezas = temas
    .filter((tema) => tema.nivel === 'fortaleza')
    .sort((a, b) => (b.porcentaje ?? 0) - (a.porcentaje ?? 0));
  const temasAReforzar = temas
    .filter((tema) => tema.nivel === 'dificultad')
    .sort((a, b) => (a.porcentaje ?? 0) - (b.porcentaje ?? 0));
  const temasAConsolidar = temas
    .filter((tema) => tema.nivel === 'en_proceso')
    .sort((a, b) => (a.porcentaje ?? 0) - (b.porcentaje ?? 0));

  const conteo = contarEstados(incisos);
  const preguntasConPuntajeCompleto = entrada.preguntas.filter(
    (pregunta) =>
      pregunta.puntaje_max > 0 &&
      pregunta.puntaje_obtenido >= pregunta.puntaje_max - 0.005,
  ).length;

  return {
    resumen: {
      porcentaje_general: calcularPorcentaje(
        entrada.nota_final ?? 0,
        entrada.puntaje_total ?? 0,
      ),
      temas_evaluados: temas.length,
      fortalezas: fortalezas.length,
      en_proceso: temasAConsolidar.length,
      dificultades: temasAReforzar.length,
      preguntas_totales: entrada.preguntas.length,
      preguntas_con_puntaje_completo: preguntasConPuntajeCompleto,
      incisos_totales: incisos.length,
      incisos_correctos: conteo.correctos,
      incisos_parciales: conteo.parciales,
      incisos_incorrectos: conteo.incorrectos,
      incisos_sin_respuesta: conteo.sinRespuesta,
    },
    temas,
    fortalezas,
    temas_a_reforzar: temasAReforzar,
    temas_a_consolidar: temasAConsolidar,
    recomendaciones: construirRecomendaciones(
      temas,
      fortalezas,
      temasAReforzar,
      temasAConsolidar,
      incisos,
    ),
    incisos,
  };
}

export type { IncisoCalculo };
