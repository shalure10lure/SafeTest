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
  const integrantes = estudiantes.map((estudiante) => ({
    estudiante_id: estudiante.estudiante_id,
    equipo_grupal_id: 20,
    entregado_en: null,
  }));
  const repositorios = new Map<unknown, { find?: jest.Mock; update?: jest.Mock }>();
  const repositorioEvaluaciones = { update: jest.fn().mockResolvedValue({ affected: 1 }) };
  repositorios.set(EquipoGrupal, { find: jest.fn().mockResolvedValue(equipos) });
  repositorios.set(EquipoIntegrante, { find: jest.fn().mockResolvedValue(integrantes) });
  repositorios.set(CalificacionEquipo, {
    find: jest.fn().mockResolvedValue([{ equipo_grupal_id: 20, nota_grupal: notaGrupal }]),
  });
  repositorios.set(CalificacionIndividual, {
    find: jest.fn().mockResolvedValue(
      notaIndividual === null
        ? []
        : [{ estudiante_id: 1, nota_individual: notaIndividual }],
    ),
  });
  repositorios.set(ValoracionPar, { find: jest.fn().mockResolvedValue([]) });
  repositorios.set(EntregaGrupal, { find: jest.fn().mockResolvedValue([]) });
  repositorios.set(EvaluacionGrupal, repositorioEvaluaciones);

  const dataSource = {
    getRepository: jest.fn((entidad: unknown) => repositorios.get(entidad)),
  };
  const acceso = {
    evaluacionDelDocente: jest.fn().mockResolvedValue(evaluacion),
    estudiantesDelParalelo: jest.fn().mockResolvedValue(estudiantes),
  };
  const servicio = new CalificacionGrupalService(
    dataSource as unknown as DataSource,
    acceso as unknown as AccesoGrupalService,
    {} as AiProvider,
    {} as IaConfig,
  );

  return { servicio, acceso, repositorioEvaluaciones };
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
});
