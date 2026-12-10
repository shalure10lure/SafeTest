import { jest } from '@jest/globals';
import type { Repository } from 'typeorm';

import { ExamenAccesoService } from './examen-acceso.service';

// Crea el servicio con repositorios simulados (solo importa el de rendición).
function montar(filas: unknown[]) {
  const rendicion = { find: jest.fn().mockResolvedValue(filas) };
  const vacio = {} as unknown as Repository<any>;
  const servicio = new ExamenAccesoService(
    vacio, // examen
    vacio, // examenPregunta
    vacio, // examenTema
    vacio, // asignacionPregunta
    vacio, // inscripcion
    vacio, // examenEstudiante
    vacio, // pregunta
    vacio, // estudiante
    rendicion as unknown as Repository<any>, // rendicion
  );
  return { servicio, rendicion };
}

describe('ExamenAccesoService.listarEstadoRendiciones', () => {
  it('consulta solo las rendiciones del estudiante autenticado', async () => {
    const { servicio, rendicion } = montar([]);

    await servicio.listarEstadoRendiciones(9);

    expect(rendicion.find).toHaveBeenCalledWith(
      expect.objectContaining({ where: { estudiante_id: 9 } }),
    );
  });

  it('expone el bloqueo como booleano y no filtra datos de más', async () => {
    const fecha = new Date('2026-11-07T14:00:00.000Z');
    const { servicio } = montar([
      {
        examen_id: '5',
        estado: 'en_curso',
        fecha_envio: null,
        bloqueada_seguridad_en: fecha,
        nota_final: '90',
      },
      {
        examen_id: 6,
        estado: 'enviada',
        fecha_envio: fecha,
        bloqueada_seguridad_en: null,
      },
    ]);

    const resultado = await servicio.listarEstadoRendiciones(9);

    expect(resultado).toEqual([
      { examen_id: 5, estado: 'en_curso', bloqueada_seguridad: true, fecha_envio: null },
      { examen_id: 6, estado: 'enviada', bloqueada_seguridad: false, fecha_envio: fecha },
    ]);
    expect(JSON.stringify(resultado)).not.toContain('nota_final');
  });
});



