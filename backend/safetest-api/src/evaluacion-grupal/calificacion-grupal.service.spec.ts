import { BadRequestException } from '@nestjs/common';
import { jest } from '@jest/globals';
import type { DataSource } from 'typeorm';

import type { IaConfig } from '../config/ia.config';
import { AccesoGrupalService } from './acceso-grupal.service';
import { CalificacionGrupalService } from './calificacion-grupal.service';
import { CalificacionEquipo } from './entity/calificacion-equipo.entity';
import { CalificacionIndividual } from './entity/calificacion-individual.entity';
import { EntregaGrupal } from './entity/entrega-grupal.entity';
import { EquipoGrupal } from './entity/equipo-grupal.entity';
import { EquipoIntegrante } from './entity/equipo-integrante.entity';
import { EvaluacionGrupal } from './entity/evaluacion-grupal.entity';
import { ValoracionPar } from './entity/valoracion-par.entity';
import type { AiProvider } from '../ia/providers/ai.provider';

function prepararServicio({
  modalidad,
  ponderacion = 70,
  notaGrupal = '90.00',
  notaIndividual = null,
  cantidadIntegrantes = 2,
}: {
  modalidad: 'documento' | 'preguntas' | 'mixta';
  ponderacion?: number;
  notaGrupal?: string;
  notaIndividual?: string | null;
  cantidadIntegrantes?: number;
}) {
  const evaluacion = {
    evaluacion_grupal_id: 8,
    paralelo_id: 4,
    titulo: 'Evaluación grupal',
    instrucciones: 'Instrucciones generales',
    rubrica: 'Rúbrica inicial',
    guia_texto: 'Guía inicial',
    modalidad,
    estado: 'publicada',
    ponderacion_grupal: ponderacion,
    evaluacion_pares: true,
    calificaciones_publicadas_en: null,
  } as unknown as EvaluacionGrupal;
  const estudiantes = Array.from({ length: cantidadIntegrantes }, (_, indice) => ({
    estudiante_id: indice + 1,
    nombre_completo: `Estudiante ${indice + 1}`,
  }));
  const equipos = [{ equipo_grupal_id: 20, nombre: 'Equipo 1', entregado_en: null }];
  const calificacion = {
    calificacion_equipo_id: 30,
    evaluacion_grupal_id: 8,
    equipo_grupal_id: 20,
    ia_estado: 'lista',
    ia_puntaje: '88.00',
    ia_resuelta: false,
    ia_entrega_version: 1,
    ia_detalle: null,
    ia_solicitada_en: null,
  } as unknown as CalificacionEquipo;
  const integrantes = estudiantes.map((estudiante) => ({
    estudiante_id: estudiante.estudiante_id,
    equipo_grupal_id: 20,
    entregado_en: null,
  }));
  const repositorios = new Map<unknown, { find?: jest.Mock; update?: jest.Mock }>();
  const repositorioEvaluaciones = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
  repositorios.set(EquipoGrupal, { find: jest.fn().mockResolvedValue(equipos) });
  repositorios.set(EquipoIntegrante, { find: jest.fn().mockResolvedValue(integrantes) });
  const repoCalificacion = {
    find: jest.fn().mockResolvedValue([{ equipo_grupal_id: 20, nota_grupal: notaGrupal }]),
    findOne: jest.fn().mockResolvedValue(calificacion),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
  };
  const repoEntrega = {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue({ version: 1 }),
  };
  repositorios.set(CalificacionEquipo, repoCalificacion);
  repositorios.set(CalificacionIndividual, {
    find: jest.fn().mockResolvedValue(
      notaIndividual === null
        ? []
        : [{ estudiante_id: 1, nota_individual: notaIndividual }],
    ),
  });
  repositorios.set(ValoracionPar, { find: jest.fn().mockResolvedValue([]) });
  repositorios.set(EntregaGrupal, repoEntrega);
  repositorios.set(EvaluacionGrupal, repositorioEvaluaciones);

  const dataSource = {
    getRepository: jest.fn((entidad: unknown) => repositorios.get(entidad)),
  };
  const acceso = {
    evaluacionDelDocente: jest.fn().mockResolvedValue(evaluacion),
    estudiantesDelParalelo: jest.fn().mockResolvedValue(estudiantes),
    equipoDeEvaluacion: jest.fn().mockResolvedValue(equipos[0]),
  };
  const servicio = new CalificacionGrupalService(
    dataSource as unknown as DataSource,
    acceso as unknown as AccesoGrupalService,
    {} as AiProvider,
    {} as IaConfig,
  );

  return { servicio, acceso, evaluacion, calificacion, repoCalificacion, repoEntrega, repositorioEvaluaciones };
}

describe('CalificacionGrupalService', () => {
  it('publica la misma nota grupal para todos sin crear ni requerir notas individuales', async () => {
    const contexto = prepararServicio({ modalidad: 'documento', notaGrupal: '88.00' });

    const tabla = await contexto.servicio.publicarCalificaciones(3, 8, false);

    expect(tabla.filas).toEqual([
      expect.objectContaining({ nota_grupal: 88, nota_individual: null, nota_final: 88 }),
      expect.objectContaining({ nota_grupal: 88, nota_individual: null, nota_final: 88 }),
    ]);
    expect(tabla.resumen).toMatchObject({ con_nota_final: 2, pendientes: 0 });
    expect(contexto.repositorioEvaluaciones.update).toHaveBeenCalledWith(
      { evaluacion_grupal_id: 8 },
      { calificaciones_publicadas_en: expect.any(Date) },
    );
  });

  it('mantiene separadas las notas grupal e individual en la modalidad mixta', async () => {
    const contexto = prepararServicio({
      modalidad: 'mixta',
      ponderacion: 70,
      notaGrupal: '90.00',
      notaIndividual: '80.00',
      cantidadIntegrantes: 1,
    });

    const tabla = await contexto.servicio.tabla(3, 8);

    expect(tabla.filas[0]).toMatchObject({
      nota_grupal: 90,
      nota_individual: 80,
      nota_final: 87,
    });
  });

  it('rechaza una nota individual para un proyecto exclusivamente grupal', async () => {
    const contexto = prepararServicio({ modalidad: 'documento' });

    await expect(
      contexto.servicio.calificarIndividual(3, 8, 1, {
        nota_individual: 75,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([
    ['rúbrica', 'rubrica', 'Rúbrica actualizada'],
    ['instrucciones', 'instrucciones', 'Instrucciones actualizadas'],
    ['guía', 'guia_texto', 'Guía actualizada'],
  ])('impide aceptar una propuesta si cambió la %s usada para generarla', async (_nombre, campo, valor) => {
    const contexto = prepararServicio({ modalidad: 'documento' });
    const huella = (
      contexto.servicio as unknown as {
        huellaConfiguracionIa: (evaluacion: EvaluacionGrupal) => string;
      }
    ).huellaConfiguracionIa(contexto.evaluacion);
    contexto.calificacion.ia_detalle = {
      criterios: [],
      advertencias: [],
      puntos_por_verificar: 0,
      desglose: false,
      huella_configuracion: huella,
    };
    (contexto.evaluacion as unknown as Record<string, unknown>)[campo] = valor;

    await expect(contexto.servicio.aceptarIa(3, 8, 20)).rejects.toThrow(/cambiaron después de esta revisión/);
    expect(contexto.repoCalificacion.update).not.toHaveBeenCalled();
  });

  it('no permite aceptar una propuesta antigua que no guardó la huella de configuración', async () => {
    const contexto = prepararServicio({ modalidad: 'documento' });
    contexto.calificacion.ia_detalle = null;
    await expect(contexto.servicio.aceptarIa(3, 8, 20)).rejects.toThrow(/cambiaron después de esta revisión/);
    expect(contexto.repoCalificacion.update).not.toHaveBeenCalled();
  });

  it('permite aceptar la propuesta cuando la configuración sigue igual', async () => {
    const contexto = prepararServicio({ modalidad: 'documento' });
    const huella = (
      contexto.servicio as unknown as {
        huellaConfiguracionIa: (evaluacion: EvaluacionGrupal) => string;
      }
    ).huellaConfiguracionIa(contexto.evaluacion);
    contexto.calificacion.ia_detalle = {
      criterios: [],
      advertencias: [],
      puntos_por_verificar: 0,
      desglose: false,
      huella_configuracion: huella,
    };
    jest.spyOn(contexto.servicio, 'seguimientoEquipo').mockResolvedValue(null as never);

    await contexto.servicio.aceptarIa(3, 8, 20);

    expect(contexto.repoCalificacion.update).toHaveBeenCalledWith(
      { calificacion_equipo_id: 30 },
      expect.objectContaining({ nota_grupal: '88.00', ia_resuelta: true }),
    );
  });

  it('limpia toda la propuesta anterior al solicitar una nueva revisión sin tocar la nota oficial', async () => {
    const contexto = prepararServicio({ modalidad: 'documento' });
    contexto.evaluacion.estado = 'publicada';
    contexto.evaluacion.disponible_hasta = new Date('2000-01-01');
    contexto.repoEntrega.findOne.mockResolvedValue({
      version: 2,
      texto_extraido: 'Documento actualizado',
    } as EntregaGrupal);
    contexto.calificacion.nota_grupal = '73.00';
    contexto.calificacion.observaciones = 'Observación oficial';
    contexto.calificacion.ia_puntaje = '88.00';
    contexto.calificacion.ia_valoracion = 'Propuesta anterior';
    contexto.calificacion.ia_explicacion = 'Análisis anterior';
    contexto.calificacion.ia_errores = [{ tipo: 'contenido', descripcion: 'Error anterior' }];
    contexto.calificacion.ia_detalle = { criterios: [{ nombre: 'Antiguo' }] };
    contexto.calificacion.ia_confianza = 0.9;
    contexto.calificacion.ia_proveedor = 'proveedor-anterior';
    contexto.calificacion.ia_modelo = 'modelo-anterior';
    contexto.calificacion.ia_entrega_version = 1;
    const ejecutarIa = contexto.servicio as unknown as {
      ejecutarIa: (evaluacion: EvaluacionGrupal, entrega: EntregaGrupal, calificacionId: number, solicitadaEn: Date) => Promise<void>;
    };
    jest.spyOn(ejecutarIa, 'ejecutarIa').mockResolvedValue(undefined);
    jest.spyOn(contexto.servicio, 'seguimientoEquipo').mockResolvedValue(null as never);

    await contexto.servicio.solicitarIa(3, 8, 20);

    expect(contexto.repoCalificacion.update).toHaveBeenCalledWith(
      { calificacion_equipo_id: 30 },
      expect.objectContaining({
        ia_estado: 'procesando',
        ia_puntaje: null,
        ia_valoracion: null,
        ia_explicacion: null,
        ia_errores: [],
        ia_detalle: null,
        ia_confianza: null,
        ia_proveedor: null,
        ia_modelo: null,
        ia_entrega_version: null,
        ia_resuelta: false,
      }),
    );
    expect(contexto.repoCalificacion.update.mock.calls[0][1]).not.toHaveProperty('nota_grupal');
    expect(contexto.repoCalificacion.update.mock.calls[0][1]).not.toHaveProperty('observaciones');
  });
});
