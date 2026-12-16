import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { Examen } from './entity/examen.entity';
import { Materia } from '../materia/entity/materia.entity';
import { Semestre } from '../semestre/entity/semestre.entity';
import { Paralelo } from '../paralelo/entity/paralelo.entity';
import { ParaleloExamen } from '../paraleloexamen/entity/paraleloexamen.entity';
import { Estudiante } from '../estudiante/entity/estudiante.entity';
import { ExamenEstudiante } from '../examenestudiante/entity/examenestudiante.entity';
import { Inscripcion } from '../inscripcion/entity/inscripcion.entity';
import { Pregunta } from '../pregunta/entity/pregunta.entity';
import { Tema } from '../tema/entity/tema.entity';
import { ExamenPregunta } from '../examenpregunta/entity/examenpregunta.entity';
import { AsignacionPregunta } from '../asignacionpregunta/entity/asignacionpregunta.entity';
import { ExamenTema } from '../examentema/entity/examentema.entity';
import { ExamenPoolSnapshot } from '../examenpoolsnapshot/entity/examen-pool-snapshot.entity';
import { ExamenPoolSnapshotTema } from '../examenpoolsnapshot/entity/examen-pool-snapshot-tema.entity';
import { ExamenPoolSnapshotPregunta } from '../examenpoolsnapshot/entity/examen-pool-snapshot-pregunta.entity';
import { ExamenPoolSnapshotInciso } from '../examenpoolsnapshot/entity/examen-pool-snapshot-inciso.entity';
import { Modelo } from '../modelo/entity/modelo.entity';
import { ModeloFormula } from '../modeloformula/entity/modeloformula.entity';
import { PreguntaModelo } from '../preguntamodelo/entity/preguntamodelo.entity';
import { RespuestaModelo } from '../respuestamodelo/entity/respuestamodelo.entity';

import { MonitoreoModule } from '../monitoreo/monitoreo.module';
import { ProgramacionModule } from '../programacion/programacion.module';
import { CodigoEstudianteController } from './codigo-estudiante.controller';
import { ExamenController } from './examen.controller';
import { ExamenEstudianteController } from './examen-estudiante.controller';
import { ExamenEstudianteRecursosController } from './examen-estudiante-recursos.controller';
import { PreguntaModule } from '../pregunta/pregunta.module';
import { ReglaCorreccionModule } from '../reglacorreccion/reglacorreccion.module';
import { ExamenService } from './examen.service';
import { ExamenGestionController } from './examen-gestion.controller';
import { ExamenGestionService } from './examen-gestion.service';
import { ExamenAccesoService } from './examen-acceso.service';
import { RendicionService } from '../rendicion/rendicion.service';
import { RendicionVencimientoWorker } from '../rendicion/rendicion-vencimiento.worker';
import { RevisionCalificacionesController } from './revision-calificaciones.controller';
import { RevisionCalificacionesService } from './revision-calificaciones.service';
import { CorreccionCodigoWorker } from './correccion-codigo.worker';
import { PublicacionResultadosDocenteController, PublicacionResultadosEstudianteController } from './publicacion-resultados.controller';
import { PublicacionResultadosService } from './publicacion-resultados.service';
import { EnvioResultadosCorreoService } from './envio-resultados-correo.service';
import { EnvioCalificacion } from '../enviocalificacion/entity/enviocalificacion.entity';
import { ConexionCorreoModule } from '../conexion-correo/conexion-correo.module';
import { EventoSeguridad } from '../eventoseguridad/entity/eventoseguridad.entity';
import { Rendicion } from '../rendicion/entity/rendicion.entity';
import { SeguridadRendicionService } from '../seguridad/seguridad-rendicion.service';
import { SeguridadRendicionEstudianteController, SeguridadRendicionDocenteController } from '../seguridad/seguridad-rendicion.controller';

import { MulterModule } from '@nestjs/platform-express';
import { RecursosConfigModule } from '../pregunta/recursos/recursos-config.module';
import { RECURSOS_CONFIG, type RecursosConfig } from '../pregunta/recursos/recursos.config';
import { RespuestaImagen } from '../respuestaimagen/entity/respuestaimagen.entity';
import { AlmacenImagenesRespuesta } from './almacen-imagenes-respuesta';
import { RespuestaImagenService } from './respuesta-imagen.service';
import {
    RespuestaImagenDocenteController,
    RespuestaImagenEstudianteController,
} from './respuesta-imagen.controller';

@Module({
    imports: [
        TypeOrmModule.forFeature([
            Examen,
            Materia,
            Semestre,
            Paralelo,
            ParaleloExamen,
            ExamenEstudiante,
            Estudiante,
            Inscripcion,
            Pregunta,
            Tema,
            ExamenPregunta,
            ExamenTema,
            ExamenPoolSnapshot,
            ExamenPoolSnapshotTema,
            ExamenPoolSnapshotPregunta,
            ExamenPoolSnapshotInciso,
            AsignacionPregunta,
            Modelo,
            ModeloFormula,
            PreguntaModelo,
            RespuestaModelo,
            EnvioCalificacion,
            EventoSeguridad,
            Rendicion,
            RespuestaImagen,
        ]),
        PreguntaModule,
        ProgramacionModule,
        RecursosConfigModule,
        MulterModule.registerAsync({
            imports: [RecursosConfigModule],
            inject: [RECURSOS_CONFIG],
            useFactory: (config: RecursosConfig) => ({
                limits: { fileSize: config.maxBytesImagen, files: 1 },
            }),
        }),
        ReglaCorreccionModule,
        ConexionCorreoModule,
        PreguntaModule,
        ReglaCorreccionModule,
        ConexionCorreoModule,
        MonitoreoModule,
    ],
    controllers: [
        ExamenController,
        ExamenGestionController,
        ExamenEstudianteController,
        CodigoEstudianteController,
        ExamenEstudianteRecursosController,
        RevisionCalificacionesController,
        PublicacionResultadosDocenteController,
        PublicacionResultadosEstudianteController,
        SeguridadRendicionEstudianteController,
        SeguridadRendicionDocenteController,
        RespuestaImagenEstudianteController,
        RespuestaImagenDocenteController,
    ],
    providers: [
        RespuestaImagenService,
        AlmacenImagenesRespuesta,
        ExamenService,
        ExamenGestionService,
        ExamenAccesoService,
        RendicionService,
        RendicionVencimientoWorker,
        RevisionCalificacionesService,
        CorreccionCodigoWorker,
        PublicacionResultadosService,
        EnvioResultadosCorreoService,
        SeguridadRendicionService,
    ],
    exports: [RevisionCalificacionesService, AlmacenImagenesRespuesta],
})
export class ExamenModule { }




