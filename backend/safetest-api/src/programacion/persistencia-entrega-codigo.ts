import { BadRequestException, ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import type { RespuestaInciso } from '../respuestainciso/entity/respuestainciso.entity';
import { EntregaCodigo } from './entity/entrega-codigo.entity';
import { prepararEntregaCodigo } from './entrega-codigo';
import { leerConfiguracionCodigoDocente } from './persistencia-codigo';

/** Solo llamar después de guardar la respuesta, bajo el lock de la rendición.
 * Una segunda invocación no reemplaza la entrega original.
 */
export async function registrarEntregaCodigo(manager: EntityManager, respuesta: RespuestaInciso, puntajeMax: string): Promise<void> {
  if (!manager.queryRunner?.isTransactionActive) throw new Error('La entrega requiere una transacción activa.');
  const clave = { estudiante_id: respuesta.estudiante_id, examen_id: respuesta.examen_id,
    pregunta_id: respuesta.pregunta_id, letra: respuesta.letra };
  if (await manager.findOneBy(EntregaCodigo, clave)) return;
  let configuracion: unknown = null;
  try {
    configuracion = await leerConfiguracionCodigoDocente(manager, clave.pregunta_id, clave.letra);
  } catch (error) {
    // Configuración ausente o inválida: conservar el código para revisión.
    // Los errores de PostgreSQL no se silencian: la transacción debe revertirse.
    if (!(error instanceof BadRequestException) && !(error instanceof ConflictException)) throw error;
  }
  const datos = prepararEntregaCodigo(respuesta.borrador_codigo, configuracion, puntajeMax);
  // La clave única también protege contra inserciones repetidas.
  await manager.getRepository(EntregaCodigo).createQueryBuilder()
    .insert().into(EntregaCodigo).values({ ...clave, ...datos }).orIgnore().execute();
}
