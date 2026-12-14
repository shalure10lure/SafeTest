import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Relation } from 'typeorm';

import { Docente } from '../../docente/entity/docente.entity';
import { Paralelo } from '../../paralelo/entity/paralelo.entity';

export const MODALIDADES_GRUPALES = ['documento', 'preguntas', 'mixta'] as const;
export type ModalidadGrupal = (typeof MODALIDADES_GRUPALES)[number];

export const MODOS_RESPUESTA = ['colaborativa', 'individual'] as const;
export type ModoRespuesta = (typeof MODOS_RESPUESTA)[number];

export const ESTADOS_EVALUACION_GRUPAL = ['borrador', 'publicada'] as const;
export type EstadoEvaluacionGrupal = (typeof ESTADOS_EVALUACION_GRUPAL)[number];

/**
 * Evaluación grupal. Vive junto a `examen` pero no lo reemplaza: las
 * evaluaciones individuales (rendición, corrección, seguridad) no se tocan.
 * La materia y el periodo se obtienen desde el paralelo.
 */
@Entity('evaluacion_grupal')
export class EvaluacionGrupal {
  @PrimaryGeneratedColumn({ name: 'evaluacion_grupal_id' })
  evaluacion_grupal_id: number;

  @Column({ name: 'docente_id', type: 'int' })
  docente_id: number;

  @Column({ name: 'paralelo_id', type: 'int' })
  paralelo_id: number;

  @Column({ type: 'varchar', length: 200 })
  titulo: string;

  @Column({ type: 'text', nullable: true })
  descripcion: string | null;

  /** Qué debe hacer el equipo. La IA lo usa como enunciado del documento. */
  @Column({ type: 'text', nullable: true })
  instrucciones: string | null;

  /** Criterios de evaluación. Los ven los estudiantes y los usa la IA. */
  @Column({ type: 'text', nullable: true })
  rubrica: string | null;

  @Column({ type: 'varchar', length: 12, default: 'documento' })
  modalidad: ModalidadGrupal;

  /** Solo aplica cuando hay preguntas. */
  @Column({ name: 'modo_respuesta', type: 'varchar', length: 12, default: 'colaborativa' })
  modo_respuesta: ModoRespuesta;

  /** Máximo de integrantes por equipo. */
  @Column({ name: 'integrantes_por_equipo', type: 'int', default: 3 })
  integrantes_por_equipo: number;

  /** Si es false, cada estudiante solo ve su propio equipo. */
  @Column({ name: 'ver_otros_equipos', type: 'boolean', default: false })
  ver_otros_equipos: boolean;

  /** Si es true, ya no se pueden mover estudiantes entre equipos. */
  @Column({ name: 'equipos_bloqueados', type: 'boolean', default: false })
  equipos_bloqueados: boolean;

  /** Activa autoevaluación y evaluación entre compañeros. */
  @Column({ name: 'evaluacion_pares', type: 'boolean', default: true })
  evaluacion_pares: boolean;

  /** Peso (0-100) de la nota grupal. La individual pesa el resto. */
  @Column({ name: 'ponderacion_grupal', type: 'int', default: 70 })
  ponderacion_grupal: number;

  @Column({ name: 'disponible_desde', type: 'timestamptz', nullable: true })
  disponible_desde: Date | null;

  @Column({ name: 'disponible_hasta', type: 'timestamptz', nullable: true })
  disponible_hasta: Date | null;

  @Column({ type: 'varchar', length: 12, default: 'borrador' })
  estado: EstadoEvaluacionGrupal;

  /** NULL = los estudiantes todavía no ven sus notas. */
  @Column({ name: 'calificaciones_publicadas_en', type: 'timestamptz', nullable: true })
  calificaciones_publicadas_en: Date | null;

  @CreateDateColumn({ name: 'creado_en', type: 'timestamptz' })
  creado_en: Date;

  @ManyToOne(() => Docente, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'docente_id' })
  docente: Relation<Docente>;

  @ManyToOne(() => Paralelo, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'paralelo_id' })
  paralelo: Relation<Paralelo>;
}
