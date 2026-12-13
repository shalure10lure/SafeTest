import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { AsignacionPregunta } from '../asignacionpregunta/entity/asignacionpregunta.entity';
import { ExamenPregunta } from '../examenpregunta/entity/examenpregunta.entity';
import { ExamenPoolSnapshotPregunta } from '../examenpoolsnapshot/entity/examen-pool-snapshot-pregunta.entity';
import { Inciso } from '../inciso/entity/inciso.entity';
import { OpcionMarcada } from '../opcionmarcada/entity/opcionmarcada.entity';
import { formatearPuntaje } from '../reglacorreccion/correccion-puntaje';
import { Rendicion } from '../rendicion/entity/rendicion.entity';
import { RespuestaInciso } from '../respuestainciso/entity/respuestainciso.entity';
import { Tema } from '../tema/entity/tema.entity';
import { calcularAportePregunta } from '../examen/puntajes-incisos';
import {
  construirRetroalimentacion,
  estadoInciso,
} from './retroalimentacion.calculos';
import type {
  EstadoInciso,
  IncisoCalculo,
  PreguntaCalculo,
  RespuestaCorrecta,
  RetroalimentacionEstudiante,
} from './retroalimentacion.types';

function explicarError(
  estado: EstadoInciso,
  puntajeObtenido: number,
  puntajeMaximo: number,
  nombreTema: string,
): string | null {
  if (estado === 'correcto') return null;

  if (estado === 'sin_respuesta') {
    return `No registraste una respuesta en este inciso. Dedica un repaso al tema «${nombreTema}» antes de la próxima evaluación.`;
  }

  const puntos = `${formatearPuntaje(puntajeObtenido)} de ${formatearPuntaje(puntajeMaximo)} puntos`;

  if (estado === 'parcial') {
    return `Obtuviste ${puntos}. Revisa el procedimiento y los criterios de corrección del tema «${nombreTema}» para completar lo que faltó.`;
  }

  return `No obtuviste puntos en este inciso (${puntos}). Vuelve sobre los conceptos del tema «${nombreTema}» y practica con un ejercicio similar.`;
}

function textoRespuestaEstudiante(
  respuesta: RespuestaInciso | undefined,
  marcadas: OpcionMarcada[],
): string | null {
  const opciones = marcadas
    .map(
      (marcada) =>
        `${marcada.nro_opcion}. ${marcada.opcion?.texto_opcion ?? `Opción ${marcada.nro_opcion}`}`,
    )
    .join(' · ');

  if (opciones) return opciones;

  const texto = respuesta?.respuesta_texto?.trim() ?? '';
  return texto.length > 0 ? texto : null;
}

function construirRespuestaCorrecta(
  inciso: Inciso,
  solucionesPublicadas: boolean,
): RespuestaCorrecta | null {
  // Las tablas de solución solo se cargan cuando el docente las autorizó.
  if (!solucionesPublicadas) return null;

  const nrosCorrectos = new Set(
    (inciso.solucionesOpcion ?? []).map((solucion) => solucion.nro_opcion),
  );
  const opcionesCorrectas = (inciso.opciones ?? [])
    .filter((opcion) => nrosCorrectos.has(opcion.nro_opcion))
    .map((opcion) => ({
      nro_opcion: opcion.nro_opcion,
      texto_opcion: opcion.texto_opcion,
    }));

  const valorCorrecto = inciso.solucion?.valor_correcto?.trim() || null;
  const tolerancia = inciso.solucion?.tolerancia?.trim() || null;
  const solucionReferencia = inciso.solucion?.rubrica?.trim() || null;

  if (
    opcionesCorrectas.length === 0 &&
    valorCorrecto === null &&
    solucionReferencia === null
  ) {
    return null;
  }

  return {
    opciones_correctas: opcionesCorrectas,
    valor_correcto: valorCorrecto,
    tolerancia,
    solucion_referencia: solucionReferencia,
  };
}

@Injectable()
export class RetroalimentacionService {
  constructor(
    @InjectRepository(Rendicion)
    private readonly rendiciones: Repository<Rendicion>,
    @InjectRepository(AsignacionPregunta)
    private readonly asignaciones: Repository<AsignacionPregunta>,
    @InjectRepository(Inciso)
    private readonly incisos: Repository<Inciso>,
    @InjectRepository(RespuestaInciso)
    private readonly respuestas: Repository<RespuestaInciso>,
    @InjectRepository(ExamenPregunta)
    private readonly examenPreguntas: Repository<ExamenPregunta>,
    @InjectRepository(ExamenPoolSnapshotPregunta)
    private readonly snapshots: Repository<ExamenPoolSnapshotPregunta>,
    @InjectRepository(Tema)
    private readonly temas: Repository<Tema>,
    @InjectRepository(OpcionMarcada)
    private readonly opcionesMarcadas: Repository<OpcionMarcada>,
  ) {}

  /**
   * Retroalimentación personalizada de una rendición publicada.
   *
   * Sigue la misma puerta de seguridad que el detalle oficial: la nota y la
   * retroalimentación solo existen después de publicar los resultados. Las
   * soluciones y la explicación de la pregunta se consultan únicamente si el
   * docente autorizó las respuestas correctas.
   */
  async obtenerParaEstudiante(
    examenId: number,
    estudianteId: number,
  ): Promise<RetroalimentacionEstudiante> {
    const rendicion = await this.rendiciones
      .createQueryBuilder('rendicion')
      .innerJoin('rendicion.estudiante', 'estudiante', 'estudiante.activo = true')
      .innerJoinAndSelect('rendicion.examen', 'examen')
      .leftJoinAndSelect('examen.materia', 'materia')
      .leftJoinAndSelect('examen.docente', 'docente')
      .where('rendicion.examen_id = :examenId', { examenId })
      .andWhere('rendicion.estudiante_id = :estudianteId', { estudianteId })
      .getOne();

    if (!rendicion) {
      throw new NotFoundException('No se encontró el resultado solicitado.');
    }

    const examen = rendicion.examen;
    const notaFinal = rendicion.nota_final;
    const fechaPublicacion = examen.resultados_publicados_en;

    if (
      examen.estado !== 'publicado' ||
      examen.calificaciones_revisadas_en === null ||
      fechaPublicacion === null ||
      rendicion.estado !== 'corregida' ||
      notaFinal === null
    ) {
      throw new ForbiddenException(
        'El resultado oficial todavía no fue publicado.',
      );
    }

    const asignaciones = await this.asignaciones.find({
      where: { examen_id: examenId, estudiante_id: estudianteId },
      relations: { pregunta: true },
      order: { orden: 'ASC' },
    });

    const ids = [...new Set(asignaciones.map((asignacion) => asignacion.pregunta_id))];
    if (ids.length === 0) {
      throw new ConflictException('La rendición no tiene preguntas asignadas.');
    }

    // Antes de autorizar, NO se consultan tablas de soluciones.
    const solucionesPublicadas = examen.respuestas_publicadas_en !== null;
    const relacionesInciso = solucionesPublicadas
      ? { solucion: true, solucionesOpcion: true, opciones: true }
      : undefined;

    const [incisos, respuestas, puntajesManuales, puntajesSnapshot, marcadas] =
      await Promise.all([
        this.incisos.find({
          where: { pregunta_id: In(ids) },
          order: { letra: 'ASC' },
          ...(relacionesInciso ? { relations: relacionesInciso } : {}),
        }),
        this.respuestas.find({
          where: {
            examen_id: examenId,
            estudiante_id: estudianteId,
            pregunta_id: In(ids),
          },
        }),
        this.examenPreguntas.find({
          where: { examen_id: examenId, pregunta_id: In(ids) },
        }),
        this.snapshots.find({
          where: { examen_id: examenId, pregunta_id: In(ids) },
        }),
        this.opcionesMarcadas.find({
          where: {
            estudiante_id: estudianteId,
            examen_id: examenId,
            pregunta_id: In(ids),
          },
          relations: { opcion: true },
        }),
      ]);

    // El tema de la pregunta dentro de esta evaluación manda; si la evaluación
    // no tiene instantánea se usa el tema actual del banco.
    const temaPorPregunta = new Map<number, number>();
    for (const fila of puntajesSnapshot) {
      temaPorPregunta.set(fila.pregunta_id, fila.tema_id);
    }
    const temaIds = [
      ...new Set(
        asignaciones.map(
          (asignacion) =>
            temaPorPregunta.get(asignacion.pregunta_id) ??
            asignacion.pregunta.tema_id,
        ),
      ),
    ];
    const temas = await this.temas.find({ where: { tema_id: In(temaIds) } });
    const temasPorId = new Map(temas.map((tema) => [tema.tema_id, tema]));

    const maximos = new Map<number, number>();
    for (const fila of puntajesSnapshot) {
      const max = Number(fila.puntaje_maximo_pregunta);
      if (Number.isFinite(max) && max > 0) maximos.set(fila.pregunta_id, max);
    }
    for (const fila of puntajesManuales) {
      const max = Number(fila.puntaje);
      if (fila.puntaje !== null && Number.isFinite(max) && max > 0) {
        maximos.set(fila.pregunta_id, max);
      }
    }

    const pesosPorPregunta = new Map<number, unknown>();
    for (const fila of puntajesManuales) {
      if (fila.puntajes_incisos !== null && fila.puntajes_incisos !== undefined) {
        pesosPorPregunta.set(fila.pregunta_id, fila.puntajes_incisos);
      }
    }

    const respuestasPorClave = new Map(
      respuestas.map((respuesta) => [
        `${respuesta.pregunta_id}:${respuesta.letra}`,
        respuesta,
      ]),
    );
    const marcadasPorClave = new Map<string, OpcionMarcada[]>();
    for (const marcada of marcadas) {
      const clave = `${marcada.pregunta_id}:${marcada.letra}`;
      const lista = marcadasPorClave.get(clave) ?? [];
      lista.push(marcada);
      marcadasPorClave.set(clave, lista);
    }

    const preguntas: PreguntaCalculo[] = [];
    const incisosCalculo: IncisoCalculo[] = [];

    for (const asignacion of asignaciones) {
      const incisosPregunta = incisos.filter(
        (inciso) => inciso.pregunta_id === asignacion.pregunta_id,
      );
      const maximoBanco = incisosPregunta.reduce(
        (suma, inciso) => suma + Number(inciso.puntaje_max),
        0,
      );
      const maximoExamen =
        maximos.get(asignacion.pregunta_id) ?? maximoBanco;
      const obtenido = calcularAportePregunta(
        incisosPregunta.map((inciso) => ({
          letra: inciso.letra,
          puntaje_max: Number(inciso.puntaje_max),
        })),
        incisosPregunta.map((inciso) => ({
          letra: inciso.letra,
          puntaje_obtenido: Number(
            respuestasPorClave.get(
              `${inciso.pregunta_id}:${inciso.letra}`,
            )?.puntaje_obtenido ?? 0,
          ),
        })),
        maximoExamen,
        pesosPorPregunta.get(asignacion.pregunta_id),
      );

      const temaId =
        temaPorPregunta.get(asignacion.pregunta_id) ??
        asignacion.pregunta.tema_id;
      const nombreTema =
        temasPorId.get(temaId)?.nombre_tema ?? 'Tema sin nombre';

      preguntas.push({
        pregunta_id: asignacion.pregunta_id,
        orden: asignacion.orden,
        tema_id: temaId,
        nombre_tema: nombreTema,
        puntaje_max: maximoExamen,
        puntaje_obtenido: obtenido,
      });

      for (const inciso of incisosPregunta) {
        const clave = `${inciso.pregunta_id}:${inciso.letra}`;
        const respuesta = respuestasPorClave.get(clave);
        const marcadasInciso = marcadasPorClave.get(clave) ?? [];
        const respuestaEstudiante = textoRespuestaEstudiante(
          respuesta,
          marcadasInciso,
        );
        const puntajeMaximo = Number(inciso.puntaje_max);
        const puntajeObtenido = Number(respuesta?.puntaje_obtenido ?? 0);
        const estado = estadoInciso(
          puntajeObtenido,
          puntajeMaximo,
          respuestaEstudiante !== null,
        );

        incisosCalculo.push({
          pregunta_id: inciso.pregunta_id,
          orden: asignacion.orden,
          letra: inciso.letra,
          tema_id: temaId,
          nombre_tema: nombreTema,
          enunciado: asignacion.pregunta.enunciado,
          enunciado_inciso: inciso.enunciado_inciso,
          puntaje_max: puntajeMaximo,
          puntaje_obtenido: Number.isFinite(puntajeObtenido)
            ? puntajeObtenido
            : 0,
          estado,
          es_error: estado !== 'correcto',
          explicacion_error: explicarError(
            estado,
            puntajeObtenido,
            puntajeMaximo,
            nombreTema,
          ),
          explicacion: solucionesPublicadas
            ? (asignacion.pregunta.explicacion ?? null)
            : null,
          retroalimentacion: respuesta?.retroalimentacion ?? null,
          respuesta_estudiante: respuestaEstudiante,
          respuesta_correcta: construirRespuestaCorrecta(
            inciso,
            solucionesPublicadas,
          ),
        });
      }
    }

    const calculo = construirRetroalimentacion({
      preguntas,
      incisos: incisosCalculo,
      nota_final: Number(notaFinal),
      puntaje_total:
        examen.puntaje_total === null ? null : Number(examen.puntaje_total),
    });

    return {
      examen_id: examenId,
      titulo: examen.titulo,
      materia: examen.materia?.nombre ?? null,
      docente: examen.docente?.nombre ?? null,
      // La nota ya validada nunca es null en este punto.
      nota_final: notaFinal,
      puntaje_total: examen.puntaje_total,
      fecha_publicacion: fechaPublicacion,
      respuestas_correctas_disponibles: solucionesPublicadas,
      ...calculo,
    };
  }
}
