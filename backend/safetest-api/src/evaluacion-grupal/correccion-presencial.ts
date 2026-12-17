import {
  formatearPuntaje,
  puntajeNumerico,
  puntajeSeleccionMultiple,
  puntajeSeleccionUnica,
  puntajeSinProcedimiento,
} from '../reglacorreccion/correccion-puntaje';

export interface ReglaPresencial {
  activo: boolean;
  parametros: Record<string, unknown>;
}

export interface IncisoSnapshotPresencial {
  letra: string;
  enunciado: string;
  tipo_respuesta: string;
  puntaje_max: number | string;
  opciones_correctas?: number[];
  solucion?: {
    valor_correcto?: number | string;
    tolerancia?: number | string;
    rubrica?: string;
  } | null;
}

export interface DetallePuntajePresencial {
  puntaje_obtenido: string | null;
  puntaje_max: string;
  estado: 'automatica' | 'revision';
  motivo?: string;
}

export interface ResultadoCorreccionObjetivaPresencial {
  puntaje_obtenido: string | null;
  detalle_puntaje: Record<string, DetallePuntajePresencial>;
  estado_correccion: 'automatica' | 'revision';
}

function numerico(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function obtenerRegla(
  reglas: ReadonlyMap<string, ReglaPresencial>,
  tipo: string,
): { puntajeParcial: boolean; penalizarIncorrectas: boolean; redondeo: number } | null {
  const regla = reglas.get(tipo);
  if (!regla) return { puntajeParcial: false, penalizarIncorrectas: false, redondeo: 2 };
  if (!regla.activo) return null;
  const parametros = regla.parametros;
  if (
    parametros.estrategia !== undefined &&
    parametros.estrategia !== 'automatica'
  ) return null;
  const parcial = parametros.puntaje_parcial ?? false;
  const penalizar = parametros.penalizar_incorrectas ?? false;
  const redondeo = parametros.redondeo_decimales ?? 2;
  if (
    typeof parcial !== 'boolean' ||
    typeof penalizar !== 'boolean' ||
    typeof redondeo !== 'number' ||
    !Number.isInteger(redondeo) ||
    redondeo < 0 ||
    redondeo > 6
  ) return null;
  return { puntajeParcial: parcial, penalizarIncorrectas: penalizar, redondeo };
}

export function corregirObjetivasPresencial(
  incisos: readonly IncisoSnapshotPresencial[],
  contenido: Record<string, unknown>,
  puntajeAsignado: number,
  reglas: ReadonlyMap<string, ReglaPresencial>,
  opcionesCorrectasConFoto: ReadonlySet<string> = new Set(),
  requiereProcedimiento = false,
): ResultadoCorreccionObjetivaPresencial {
  const maximosOriginales = incisos.map((inciso) => numerico(inciso.puntaje_max) ?? 0);
  const totalOriginal = maximosOriginales.reduce((sum, maximo) => sum + maximo, 0);
  const detalle: Record<string, DetallePuntajePresencial> = {};
  let total = 0;
  let requiereRevision = false;

  incisos.forEach((inciso, indice) => {
    const maximoOriginal = maximosOriginales[indice];
    const maximo = totalOriginal > 0
      ? puntajeAsignado * maximoOriginal / totalOriginal
      : puntajeAsignado / Math.max(incisos.length, 1);
    const item = typeof contenido[inciso.letra] === 'object' && contenido[inciso.letra] !== null
      ? contenido[inciso.letra] as Record<string, unknown>
      : {};
    const regla = obtenerRegla(reglas, inciso.tipo_respuesta);
    const seleccionadas = Array.isArray(item.seleccionadas)
      ? item.seleccionadas.filter((value): value is number => typeof value === 'number')
      : [];
    let puntaje: number | null = null;
    let motivo: string | undefined;

    if (inciso.tipo_respuesta === 'desarrollo') {
      if (
        (typeof item.texto !== 'string' || item.texto.trim().length === 0) &&
        !opcionesCorrectasConFoto.has(inciso.letra)
      ) {
        puntaje = 0;
      } else {
        motivo = 'La respuesta requiere revisión docente.';
      }
    } else if (opcionesCorrectasConFoto.has(inciso.letra)) {
      motivo = 'El procedimiento adjunto requiere revisión.';
    } else if (!regla) {
      motivo = 'La regla de corrección requiere revisión docente.';
    } else if (inciso.tipo_respuesta === 'opcion_unica' || inciso.tipo_respuesta === 'verdadero_falso') {
      if ((inciso.opciones_correctas?.length ?? 0) > 0) {
        puntaje = puntajeSeleccionUnica({
          puntajeMax: maximo,
          correctas: inciso.opciones_correctas ?? [],
          seleccionadas,
        });
      } else {
        motivo = 'La pregunta no tiene una solución disponible para corregir.';
      }
    } else if (inciso.tipo_respuesta === 'opcion_multiple') {
      if ((inciso.opciones_correctas?.length ?? 0) > 0) {
        puntaje = puntajeSeleccionMultiple({
          puntajeMax: maximo,
          correctas: inciso.opciones_correctas ?? [],
          seleccionadas,
          puntajeParcial: regla.puntajeParcial,
          penalizarIncorrectas: regla.penalizarIncorrectas,
        });
      } else {
        motivo = 'La pregunta no tiene una solución disponible para corregir.';
      }
    } else if (inciso.tipo_respuesta === 'numerica') {
      const respuesta = numerico(item.numero);
      const correcta = numerico(inciso.solucion?.valor_correcto);
      if (respuesta !== null && correcta !== null) {
        puntaje = puntajeNumerico({
          puntajeMax: maximo,
          respuesta,
          valorCorrecto: correcta,
          tolerancia: numerico(inciso.solucion?.tolerancia) ?? 0,
          redondeoDecimales: regla.redondeo,
        });
      } else if (correcta === null) {
        motivo = 'La pregunta no tiene una solución disponible para corregir.';
      } else {
        puntaje = 0;
      }
    } else {
      motivo = 'El tipo de respuesta requiere revisión docente.';
    }

    if (puntaje !== null && requiereProcedimiento && !opcionesCorrectasConFoto.has(inciso.letra)) {
      puntaje = puntajeSinProcedimiento(puntaje);
    }
    if (puntaje === null) {
      requiereRevision = true;
      detalle[inciso.letra] = {
        puntaje_obtenido: null,
        puntaje_max: formatearPuntaje(maximo),
        estado: 'revision',
        ...(motivo ? { motivo } : {}),
      };
    } else {
      total += puntaje;
      detalle[inciso.letra] = {
        puntaje_obtenido: formatearPuntaje(puntaje),
        puntaje_max: formatearPuntaje(maximo),
        estado: 'automatica',
      };
    }
  });

  return {
    puntaje_obtenido: requiereRevision ? null : formatearPuntaje(total),
    detalle_puntaje: detalle,
    estado_correccion: requiereRevision ? 'revision' : 'automatica',
  };
}
