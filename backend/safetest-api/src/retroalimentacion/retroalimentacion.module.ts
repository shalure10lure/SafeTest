import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AsignacionPregunta } from '../asignacionpregunta/entity/asignacionpregunta.entity';
import { ExamenPregunta } from '../examenpregunta/entity/examenpregunta.entity';
import { ExamenPoolSnapshotPregunta } from '../examenpoolsnapshot/entity/examen-pool-snapshot-pregunta.entity';
import { Inciso } from '../inciso/entity/inciso.entity';
import { OpcionMarcada } from '../opcionmarcada/entity/opcionmarcada.entity';
import { Rendicion } from '../rendicion/entity/rendicion.entity';
import { RespuestaInciso } from '../respuestainciso/entity/respuestainciso.entity';
import { Tema } from '../tema/entity/tema.entity';
import { RetroalimentacionController } from './retroalimentacion.controller';
import { RetroalimentacionService } from './retroalimentacion.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Rendicion,
      AsignacionPregunta,
      Inciso,
      RespuestaInciso,
      ExamenPregunta,
      ExamenPoolSnapshotPregunta,
      Tema,
      OpcionMarcada,
    ]),
  ],
  controllers: [RetroalimentacionController],
  providers: [RetroalimentacionService],
})
export class RetroalimentacionModule {}
