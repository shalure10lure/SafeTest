import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { AppController } from './app.controller';
import { AppService } from './app.service';

import { AuthModule } from './auth/auth.module';
import { ParaleloModule } from './paralelo/paralelo.module';

import { AsignacionPregunta } from './asignacionpregunta/entity/asignacionpregunta.entity';
import { Docente } from './docente/entity/docente.entity';
import { EnvioCalificacion } from './enviocalificacion/entity/enviocalificacion.entity';
import { Estudiante } from './estudiante/entity/estudiante.entity';
import { EventoSeguridad } from './eventoseguridad/entity/eventoseguridad.entity';
import { Examen } from './examen/entity/examen.entity';
import { ExamenModule } from './examen/examen.module';
import { ExamenEstudiante } from './examenestudiante/entity/examenestudiante.entity';
import { ExamenPregunta } from './examenpregunta/entity/examenpregunta.entity';
import { ExamenTema } from './examentema/entity/examentema.entity';
import { ExamenPoolSnapshot } from './examenpoolsnapshot/entity/examen-pool-snapshot.entity';
import { ExamenPoolSnapshotTema } from './examenpoolsnapshot/entity/examen-pool-snapshot-tema.entity';
import { ExamenPoolSnapshotPregunta } from './examenpoolsnapshot/entity/examen-pool-snapshot-pregunta.entity';
import { ExamenPoolSnapshotInciso } from './examenpoolsnapshot/entity/examen-pool-snapshot-inciso.entity';
import { Formula } from './formula/entity/formula.entity';
import { FormulaElegida } from './formulaelegida/entity/formulaelegida.entity';
import { Inciso } from './inciso/entity/inciso.entity';
import { Inscripcion } from './inscripcion/entity/inscripcion.entity';
import { Materia } from './materia/entity/materia.entity';
import { Opcion } from './opcion/entity/opcion.entity';
import { OpcionMarcada } from './opcionmarcada/entity/opcionmarcada.entity';
import { Paralelo } from './paralelo/entity/paralelo.entity';
import { ParaleloExamen } from './paraleloexamen/entity/paraleloexamen.entity';
import { ParaleloPregunta } from './paralelopregunta/entity/paralelopregunta.entity';
import { Pregunta } from './pregunta/entity/pregunta.entity';
import { PreguntaCompetencia } from './preguntacompetencia/entity/preguntacompetencia.entity';
import { PreguntaRecurso } from './preguntarecurso/entity/preguntarecurso.entity';
import { ReglaCorreccion } from './reglacorreccion/entity/reglacorreccion.entity';
import { Rendicion } from './rendicion/entity/rendicion.entity';
import { RespuestaInciso } from './respuestainciso/entity/respuestainciso.entity';
import { Semestre } from './semestre/entity/semestre.entity';
import { SolucionFormula } from './solucionformula/entity/solucionformula.entity';
import { SolucionInciso } from './solucioninciso/entity/solucioninciso.entity';
import { SolucionOpcion } from './solucionopcion/entity/solucionopcion.entity';
import { SolucionTexto } from './soluciontexto/entity/soluciontexto.entity';
import { Tema } from './tema/entity/tema.entity';
import { MateriaModule } from './materia/materia.module';
import { SemestreModule } from './semestre/semestre.module';
import { Invitacion } from './invitacion/entity/invitacion.entity';
import { InvitacionModule } from './invitacion/invitacion.module';
import { ConexionCorreoModule } from './conexion-correo/conexion-correo.module';
import { MaterialAcademico } from './materialacademico/entity/materialacademico.entity';
import { IaGeneracion } from './iageneracion/entity/iageneracion.entity';
import { IaGeneracionMaterial } from './iageneracionmaterial/entity/iageneracionmaterial.entity';
import { IaPropuestaPregunta } from './iapropuestapregunta/entity/iapropuestapregunta.entity';
import { IaSolucionReferencia } from './iasolucionreferencia/entity/iasolucionreferencia.entity';
import { TemaModule } from './tema/tema.module';
import { PreguntaModule } from './pregunta/pregunta.module';
import { ReglaCorreccionModule } from './reglacorreccion/reglacorreccion.module';
import { CorreccionIaModule } from './correccionia/correccionia.module';
import { EstadisticasModule } from './estadisticas/estadisticas.module';
import { PanelDocenteModule } from './panel-docente/panel-docente.module';
import { ConfiguracionAcademicaModule } from './configuracion-academica/configuracion-academica.module';
import { RetroalimentacionModule } from './retroalimentacion/retroalimentacion.module';
import { ProgramacionModule } from './programacion/programacion.module';
import { IaModule } from './ia/ia.module';
import { IaGeneracionModule } from './iageneracion/iageneracion.module';
import { MaterialAcademicoModule } from './materialacademico/materialacademico.module';
import { EvaluacionGrupalModule } from './evaluacion-grupal/evaluacion-grupal.module';
import { JwtAuthGuard } from './auth/guards/jwt-auth.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),

    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],

      useFactory: (configService: ConfigService) => ({
        type: 'postgres',

        host: configService.get<string>('DB_HOST'),
        port: Number(configService.get<string>('DB_PORT')),

        username: configService.get<string>('DB_USERNAME'),
        password: configService.get<string>('DB_PASSWORD'),
        database: configService.get<string>('DB_NAME'),

        entities: [
          AsignacionPregunta,
          Docente,
          EnvioCalificacion,
          Estudiante,
          EventoSeguridad,
          Examen,
          ExamenEstudiante,
          ExamenPregunta,
          ExamenTema,
          ExamenPoolSnapshot,
          ExamenPoolSnapshotTema,
          ExamenPoolSnapshotPregunta,
          ExamenPoolSnapshotInciso,
          Formula,
          FormulaElegida,
          Inciso,
          Inscripcion,
          Materia,
          Opcion,
          OpcionMarcada,
          Paralelo,
          ParaleloExamen,
          ParaleloPregunta,
          Pregunta,
          PreguntaCompetencia,
          PreguntaRecurso,
          ReglaCorreccion,
          Rendicion,
          RespuestaInciso,
          Semestre,
          SolucionFormula,
          SolucionInciso,
          SolucionOpcion,
          SolucionTexto,
          Tema,
          Invitacion,
          MaterialAcademico,
          IaGeneracion,
          IaGeneracionMaterial,
          IaPropuestaPregunta,
          IaSolucionReferencia,
        ],
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),

    AuthModule,
    MateriaModule,
    SemestreModule,
    TemaModule,
    PreguntaModule,
    ParaleloModule,
    InvitacionModule,
    ConexionCorreoModule,
    ExamenModule,
    IaModule,
    IaGeneracionModule,
    MaterialAcademicoModule,
    ReglaCorreccionModule,
    CorreccionIaModule,
    EstadisticasModule,
    PanelDocenteModule,
    ConfiguracionAcademicaModule,
    RetroalimentacionModule,
    EvaluacionGrupalModule,
    ProgramacionModule,
  ],

  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
  ],
})
export class AppModule { }


