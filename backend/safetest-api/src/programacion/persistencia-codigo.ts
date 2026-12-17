import { BadRequestException, ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import {
  ErrorConfiguracionCodigo,
  validarConfiguracionCodigo,
  type ConfiguracionCodigo,
} from './configuracion-codigo';
import { EjercicioCodigo } from './entity/ejercicio-codigo.entity';
import { CasoPruebaCodigo } from './entity/caso-prueba-codigo.entity';
import { Inciso } from '../inciso/entity/inciso.entity';

/** Convierte errores de dominio en respuestas HTTP 400 sin perder el mensaje. */
export function validarCodigoParaBanco(valor: unknown): ConfiguracionCodigo {
  try {
    return validarConfiguracionCodigo(valor);
  } catch (error) {
    if (error instanceof ErrorConfiguracionCodigo) {
      throw new BadRequestException(error.message);
    }
    throw error;
  }
}

/**
 * Guarda o reemplaza el ejercicio y sus casos en la transacción del banco.
 * El llamador debe haber bloqueado la pregunta y verificado su propiedad y
 * congelación (o haberla creado dentro de esta misma transacción).
 * No utilizar desde un controlador directamente.
 */
export async function guardarConfiguracionCodigo(
  manager: EntityManager,
  preguntaId: number,
  letra: string,
  valor: unknown,
): Promise<ConfiguracionCodigo> {
  if (!manager.queryRunner?.isTransactionActive) {
    throw new Error('La configuración de código requiere una transacción activa.');
  }
  const configuracion = validarCodigoParaBanco(valor);
  const clave = { pregunta_id: preguntaId, letra };
  const inciso = await manager.findOneBy(Inciso, clave);
  if (inciso?.tipo_respuesta !== 'codigo') {
    throw new ConflictException('El inciso no es un ejercicio de programación.');
  }
  const anterior = await manager.findOneBy(EjercicioCodigo, clave);
  const ejercicio = await manager.save(manager.create(EjercicioCodigo, {
    ...clave,
    ...(anterior ? { ejercicio_id: anterior.ejercicio_id } : {}),
    lenguajes_permitidos: configuracion.lenguajes_permitidos,
    codigo_inicial: configuracion.codigo_inicial,
  }));
  // Conserva el ID del ejercicio; reemplaza todos los casos en orden.
  if (anterior) {
    await manager.delete(CasoPruebaCodigo, { ejercicio_id: ejercicio.ejercicio_id });
  }
  await manager.save(CasoPruebaCodigo, configuracion.casos.map((caso, indice) =>
    manager.create(CasoPruebaCodigo, {
      ejercicio_id: ejercicio.ejercicio_id,
      orden: indice + 1,
      ...caso,
    }),
  ));
  return configuracion;
}

/** Proyección privada para edición docente. Nunca usar en la rendición. */
export async function leerConfiguracionCodigoDocente(
  manager: EntityManager,
  preguntaId: number,
  letra: string,
): Promise<ConfiguracionCodigo> {
  const ejercicio = await manager.findOneBy(EjercicioCodigo, {
    pregunta_id: preguntaId, letra,
  });
  if (!ejercicio) {
    throw new ConflictException('El ejercicio no tiene configuración de programación.');
  }
  const casos = await manager.getRepository(CasoPruebaCodigo).find({
    where: { ejercicio_id: ejercicio.ejercicio_id },
    order: { orden: 'ASC' },
  });
  return validarCodigoParaBanco({
    lenguajes_permitidos: ejercicio.lenguajes_permitidos,
    codigo_inicial: ejercicio.codigo_inicial,
    casos: casos.map(({ entrada, salida_esperada, peso, es_publico }) => ({
      entrada, salida_esperada, peso, es_publico,
    })),
  });
}
