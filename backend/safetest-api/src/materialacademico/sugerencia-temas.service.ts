import {
  BadGatewayException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { IA_CONFIG, type IaConfig } from '../config/ia.config';
import { ErrorGeneracionIa } from '../ia/ia.errors';
import { AI_PROVIDER, type AiProvider } from '../ia/providers/ai.provider';
import { normalizarNombreTema } from '../ia/providers/gemini-temas';
import { Materia } from '../materia/entity/materia.entity';
import { Tema } from '../tema/entity/tema.entity';
import { MaterialAcademico } from './entity/materialacademico.entity';

/** Máximo de temas que se piden a la IA por material. */
const MAX_TEMAS_SUGERIDOS = 10;

export interface SugerenciaTema {
  /** Nombre propuesto por la IA (el docente puede editarlo). */
  nombre: string;
  /** true si la materia ya tiene un tema con ese nombre. */
  ya_existe: boolean;
}

export interface SugerenciaTemasRespuesta {
  material_id: number;
  materia_id: number;
  materia: string;
  sugerencias: SugerenciaTema[];
}

/**
 * Sugiere temas a partir del texto de un material. NO guarda nada: el
 * docente revisa la lista y los temas se crean con el servicio de temas
 * existente. Respeta la autorización explícita del material para IA.
 */
@Injectable()
export class SugerenciaTemasService {
  constructor(
    @InjectRepository(MaterialAcademico)
    private readonly materialRepository: Repository<MaterialAcademico>,

    @InjectRepository(Tema)
    private readonly temaRepository: Repository<Tema>,

    @Inject(AI_PROVIDER) private readonly proveedor: AiProvider,

    @Inject(IA_CONFIG) private readonly config: IaConfig,
  ) {}

  async sugerir(
    docenteId: number,
    materialId: number,
  ): Promise<SugerenciaTemasRespuesta> {
    // Solo materiales del docente autenticado.
    const material = await this.materialRepository.findOne({
      where: { material_id: materialId, docente_id: docenteId },
      relations: { materia: true },
    });

    if (!material) {
      throw new NotFoundException('Material no encontrado');
    }

    if (!material.activo) {
      throw new ConflictException('El material está inactivo.');
    }

    const texto = material.texto_extraido?.trim() ?? '';
    if (texto.length === 0) {
      throw new ConflictException(
        'El material no tiene texto extraído, así que la IA no puede analizarlo.',
      );
    }

    // El texto solo se envía al proveedor si el docente lo autorizó.
    if (!material.autorizado_ia) {
      throw new ConflictException(
        'Autoriza este material para IA antes de pedir sugerencias de temas.',
      );
    }

    if (!this.proveedor.sugerirTemas) {
      throw new ServiceUnavailableException(
        'El proveedor de IA configurado no ofrece sugerencias de temas.',
      );
    }

    const existentes = await this.temaRepository.find({
      where: { materia_id: material.materia_id },
      select: { nombre_tema: true },
    });
    const nombresExistentes = existentes.map((tema) => tema.nombre_tema);

    let resultado;
    try {
      resultado = await this.proveedor.sugerirTemas({
        materia: (material.materia as Materia | undefined)?.nombre ?? '',
        titulo: material.titulo,
        texto,
        temas_existentes: nombresExistentes,
        max_temas: MAX_TEMAS_SUGERIDOS,
      });
    } catch (error) {
      throw this.traducirError(error);
    }

    const claves = new Set(nombresExistentes.map(normalizarNombreTema));

    return {
      material_id: material.material_id,
      materia_id: material.materia_id,
      materia: (material.materia as Materia | undefined)?.nombre ?? '',
      sugerencias: resultado.temas.map((nombre) => ({
        nombre,
        ya_existe: claves.has(normalizarNombreTema(nombre)),
      })),
    };
  }

  // Convierte los errores del proveedor en respuestas HTTP claras.
  private traducirError(error: unknown): Error {
    if (error instanceof ErrorGeneracionIa) {
      if (
        error.motivo === 'material_insuficiente' ||
        error.motivo === 'respuesta_invalida' ||
        error.motivo === 'contenido_bloqueado' ||
        error.motivo === 'materiales_no_disponibles'
      ) {
        return new UnprocessableEntityException(error.message);
      }
      return new BadGatewayException(error.message);
    }

    return new BadGatewayException(
      'No se pudieron sugerir temas en este momento. Inténtalo de nuevo.',
    );
  }
}
