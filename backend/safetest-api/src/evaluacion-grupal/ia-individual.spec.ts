import { jest } from '@jest/globals';
import { CalificacionGrupalService } from './calificacion-grupal.service';

it('sin respuestas no llama a la IA ni inventa nota', async () => {
  const upsert = jest.fn<(fila: unknown, claves: string[]) => Promise<void>>();
  const corregirRespuesta = jest.fn();
  const repo = {
    find: async () => [{ pregunta_grupal_id: 1, puntaje: '10', enunciado: 'x' }],
    findOneBy: async () => ({ entregado_en: new Date() }),
    findBy: async () => [],
    upsert,
  };
  const acceso = {
    evaluacionDelDocente: async () => ({ estado: 'publicada' }),
    equipoDelEstudiante: async () => ({ equipo_grupal_id: 2 }),
  };
  const servicio = new CalificacionGrupalService(
    { getRepository: () => repo } as never, acceso as never, { corregirRespuesta } as never, {} as never,
  );
  jest.spyOn(servicio, 'seguimientoEquipo').mockResolvedValue({} as never);

  await servicio.solicitarIaIndividual(1, 1, 3);

  expect(corregirRespuesta).not.toHaveBeenCalled();
  expect(upsert.mock.calls[0][0]).toMatchObject({ ia_propuesta: { nota: null } });
});
