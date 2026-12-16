import { jest } from '@jest/globals';
import type { DataSource } from 'typeorm';

import { PanelDocenteService } from './panel-docente.service';

// Simula DataSource.query respondiendo según la tabla consultada.
function montar(respuestas: {
  correcciones?: unknown[];
  bloqueos?: unknown[];
  invitaciones?: unknown[];
}) {
  const query = jest.fn(async (sql: string, _parametros?: unknown[]) => {
    if (sql.includes("r.estado = 'enviada'") && sql.includes('GROUP BY e.examen_id')) {
      return respuestas.correcciones ?? [];
    }
    if (sql.includes('bloqueada_seguridad_en IS NOT NULL')) {
      return respuestas.bloqueos ?? [];
    }
    if (sql.includes("i.estado = 'error'") && sql.includes('GROUP BY p.paralelo_id')) {
      return respuestas.invitaciones ?? [];
    }
    return [];
  });
  const servicio = new PanelDocenteService({ query } as unknown as DataSource);
  return { servicio, query };
}

describe('PanelDocenteService.consultarAvisos', () => {
  it('arma avisos de corrección, seguridad e invitaciones, lo más reciente primero', async () => {
    const { servicio } = montar({
      correcciones: [
        { examen_id: 7, titulo: 'Parcial 1', cantidad: 3, fecha: '2026-11-29T10:00:00.000Z' },
      ],
      bloqueos: [
        { examen_id: 7, titulo: 'Parcial 1', cantidad: 1, fecha: '2026-11-29T12:00:00.000Z' },
      ],
      invitaciones: [
        { paralelo_id: 2, nombre_paralelo: 'Paralelo A', cantidad: 2, fecha: '2026-11-28T09:00:00.000Z' },
      ],
    });

    const avisos = await (servicio as unknown as {
      consultarAvisos: (id: number) => Promise<{ tipo: string; titulo: string; href: string }[]>;
    }).consultarAvisos(5);

    expect(avisos.map((aviso) => aviso.tipo)).toEqual(['seguridad', 'correccion', 'invitacion']);
    expect(avisos[1].titulo).toBe('3 entregas por corregir');
    expect(avisos[0].titulo).toBe('1 estudiante bloqueado por seguridad');
    expect(avisos[0].href).toBe('/docente/evaluaciones/7/seguridad');
    expect(avisos[2].href).toBe('/docente/paralelos/2');
  });

  it('siempre filtra por el docente autenticado', async () => {
    const { servicio, query } = montar({});

    await (servicio as unknown as { consultarAvisos: (id: number) => Promise<unknown> }).consultarAvisos(42);

    expect(query).toHaveBeenCalledTimes(3);
    for (const llamada of query.mock.calls) {
      expect(llamada[1]).toEqual([42]);
    }
  });
});



