import { jest } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import type { DataSource } from 'typeorm';

import { ParaleloEstudianteService } from './paralelo-estudiante.service';

// Query builder simulado: cada método devuelve el mismo objeto (encadenable).
function qb(resultado: { getMany?: unknown; getOne?: unknown; getRawMany?: unknown }) {
  const cadena: Record<string, jest.Mock> = {};
  for (const metodo of [
    'innerJoin', 'innerJoinAndSelect', 'leftJoinAndSelect', 'where',
    'andWhere', 'orderBy', 'addOrderBy', 'select',
  ]) {
    cadena[metodo] = jest.fn().mockReturnValue(cadena);
  }
  cadena.getMany = jest.fn().mockResolvedValue(resultado.getMany ?? []);
  cadena.getOne = jest.fn().mockResolvedValue(resultado.getOne ?? null);
  cadena.getRawMany = jest.fn().mockResolvedValue(resultado.getRawMany ?? []);
  return cadena;
}

function montar(constructores: Record<string, ReturnType<typeof qb>>) {
  const dataSource = {
    getRepository: (entidad: { name: string }) => ({
      createQueryBuilder: () => constructores[entidad.name],
    }),
  } as unknown as DataSource;
  return new ParaleloEstudianteService(dataSource);
}

describe('ParaleloEstudianteService', () => {
  it('lista los paralelos con materia, periodo y docente', async () => {
    const servicio = montar({
      Inscripcion: qb({
        getMany: [
          {
            paralelo: {
              paralelo_id: 3,
              nombre_paralelo: 'Paralelo A',
              materia: { nombre: 'Cálculo I' },
              semestre: { gestion: '2026-II' },
              docente: { nombre: 'Ana Rivas' },
            },
          },
        ],
      }),
    });

    await expect(servicio.listarParalelos(9)).resolves.toEqual([
      {
        paralelo_id: 3,
        nombre_paralelo: 'Paralelo A',
        materia: 'Cálculo I',
        periodo: '2026-II',
        docente: 'Ana Rivas',
      },
    ]);
  });

  it('responde 404 si el estudiante no está inscrito en el paralelo', async () => {
    const servicio = montar({ Inscripcion: qb({ getOne: null }) });

    await expect(servicio.detalleParalelo(3, 9)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('el historial marca qué evaluaciones tienen retroalimentación', async () => {
    const servicio = montar({
      Rendicion: qb({
        getMany: [
          {
            examen_id: 5,
            nota_final: '4',
            fecha_envio: null,
            examen: {
              titulo: 'Parcial 1',
              puntaje_total: '5',
              materia: { nombre: 'Física' },
              semestre: { gestion: '2026-II' },
            },
          },
          {
            examen_id: 6,
            nota_final: '3',
            fecha_envio: null,
            examen: { titulo: 'Quiz 1', puntaje_total: '5', materia: null, semestre: null },
          },
        ],
      }),
      RespuestaInciso: qb({ getRawMany: [{ examen_id: '5' }] }),
    });

    const resultado = await servicio.historial(9);

    expect(resultado.map((fila) => fila.retroalimentacion_disponible)).toEqual([
      true,
      false,
    ]);
    expect(resultado[1].materia).toBeNull();
  });
});



