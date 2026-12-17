import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { TypeOrmModule } from '@nestjs/typeorm';

import { IaModule } from '../ia/ia.module';
import { AlmacenImagenesPregunta } from '../pregunta/recursos/almacen-imagenes-pregunta';
import { RecursosConfigModule } from '../pregunta/recursos/recursos-config.module';
import {
  AsignacionPreguntaGrupal,
  CriterioGrupal,
  SeleccionPreguntaGrupal,
  SnapshotPreguntaGrupal,
} from './entity/examen-presencial.entity';
import {
  RendicionPresencialGrupal,
  RespuestaPresencialGrupal,
  RespuestaImagenPresencialGrupal,
} from './entity/rendicion-presencial.entity';
import { SeleccionPresencialService } from './seleccion-presencial.service';
import { ExtractorTextoService } from '../materialacademico/extraccion/extractor-texto.service';
import { AccesoGrupalService } from './acceso-grupal.service';
import { AlmacenEntregas, maxBytesEntrega } from './almacen-entregas';
import { CalificacionGrupalService } from './calificacion-grupal.service';
import { ActividadEquipo } from './entity/actividad-equipo.entity';
import { AvisoEvaluacionGrupal } from './entity/aviso-evaluacion-grupal.entity';
import { CorreccionEvaluacionGrupal } from './entity/correccion-evaluacion-grupal.entity';
import { CalificacionEquipo } from './entity/calificacion-equipo.entity';
import { CalificacionIndividual } from './entity/calificacion-individual.entity';
import { EntregaGrupal } from './entity/entrega-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { PreguntaGrupal } from './entity/pregunta-grupal.entity';
import { RespuestaGrupal } from './entity/respuesta-grupal.entity';
import { TareaEquipo } from './entity/tarea-equipo.entity';
import { PropuestasPreguntasService } from './propuestas-preguntas.service';
import { ValoracionPar } from './entity/valoracion-par.entity';
import { EquiposGrupalesService } from './equipos-grupales.service';
import { EstudianteGrupalService } from './estudiante-grupal.service';
import { EvaluacionGrupalDocenteController } from './evaluacion-grupal-docente.controller';
import { EvaluacionGrupalEstudianteController } from './evaluacion-grupal-estudiante.controller';
import { EvaluacionGrupalService } from './evaluacion-grupal.service';
import { RendicionPresencialService } from './rendicion-presencial.service';
import { RendicionPresencialWorker } from './rendicion-presencial.worker';
import { AlmacenImagenesRespuesta } from '../examen/almacen-imagenes-respuesta';

/**
 * Evaluaciones grupales: equipos, trabajo colaborativo, entregas por equipo,
 * corrección asistida por IA y notas grupal + individual.
 *
 * Reutiliza lo que ya existe: la autenticación (guards), el proveedor de IA de
 * corrección (IaModule) y la extracción de texto de PDF/DOCX/TXT. No modifica
 * el módulo de exámenes ni la rendición individual.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      EvaluacionGrupal,
      EquipoGrupal,
      EquipoIntegrante,
      PreguntaGrupal,
      RespuestaGrupal,
      TareaEquipo,
      ActividadEquipo,
      EntregaGrupal,
      CalificacionEquipo,
      CalificacionIndividual,
      ValoracionPar,
      AvisoEvaluacionGrupal,
      CorreccionEvaluacionGrupal,
      CriterioGrupal,
      SeleccionPreguntaGrupal,
      SnapshotPreguntaGrupal,
      AsignacionPreguntaGrupal,
      RendicionPresencialGrupal,
      RespuestaPresencialGrupal,
      RespuestaImagenPresencialGrupal,
    ]),
    RecursosConfigModule,
    IaModule,
    MulterModule.register({ limits: { fileSize: maxBytesEntrega(), files: 1 } }),
  ],
  controllers: [EvaluacionGrupalDocenteController, EvaluacionGrupalEstudianteController],
  providers: [
    AccesoGrupalService,
    AlmacenEntregas,
    ExtractorTextoService,
    EvaluacionGrupalService,
    EquiposGrupalesService,
    CalificacionGrupalService,
    EstudianteGrupalService,
    PropuestasPreguntasService,
    SeleccionPresencialService,
    RendicionPresencialService,
    RendicionPresencialWorker,
    AlmacenImagenesRespuesta,
    AlmacenImagenesPregunta,
  ],
})
export class EvaluacionGrupalModule {}
