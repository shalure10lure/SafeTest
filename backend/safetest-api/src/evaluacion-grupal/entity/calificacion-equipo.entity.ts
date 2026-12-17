import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import type { Relation } from 'typeorm';

import type { DetalleIa } from '../ia-evidencias';
import { EquipoGrupal } from './equipo-grupal.entity';
import { EvaluacionGrupal } from './evaluacion-grupal.entity';

export const ESTADOS_IA = ['sin_solicitar', 'procesando', 'lista', 'error'] as const;
export type EstadoIa = (typeof ESTADOS_IA)[number];

export interface ErrorIaDocumento {
  tipo: string;
  descripcion: string;
  ubicacion?: string;
}

/**
 * Nota grupal de un equipo. La propuesta de la IA vive en columnas `ia_*` y
 * NUNCA se convierte en nota por sí sola: el docente la acepta, la edita o la
 * descarta.
 */
@Entity('calificacion_equipo')
export class CalificacionEquipo {
  @PrimaryGeneratedColumn({ name: 'calificacion_equipo_id' })
  calificacion_equipo_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @Column({ name: 'equipo_grupal_id', type: 'int' })
  equipo_grupal_id: number;

  @Column({ name: 'nota_grupal', type: 'numeric', precision: 5, scale: 2, nullable: true })
  nota_grupal: string | null;

  @Column({ type: 'text', nullable: true })
  observaciones: string | null;

  /** 'manual' | 'ia' (aceptada tal cual) | 'ia_editada' */
  @Column({ name: 'nota_origen', type: 'varchar', length: 12, nullable: true })
  nota_origen: string | null;

  @Column({ name: 'calificada_en', type: 'timestamptz', nullable: true })
  calificada_en: Date | null;

  @Column({ name: 'ia_estado', type: 'varchar', length: 15, default: 'sin_solicitar' })
  ia_estado: EstadoIa;

  @Column({ name: 'ia_puntaje', type: 'numeric', precision: 5, scale: 2, nullable: true })
  ia_puntaje: string | null;

  @Column({ name: 'ia_valoracion', type: 'text', nullable: true })
  ia_valoracion: string | null;

  @Column({ name: 'ia_explicacion', type: 'text', nullable: true })
  ia_explicacion: string | null;

  @Column({ name: 'ia_errores', type: 'jsonb', default: () => "'[]'::jsonb" })
  ia_errores: ErrorIaDocumento[];

  @Column({ name: 'ia_confianza', type: 'numeric', precision: 4, scale: 3, nullable: true })
  ia_confianza: string | null;

  @Column({ name: 'ia_proveedor', type: 'varchar', length: 30, nullable: true })
  ia_proveedor: string | null;

  @Column({ name: 'ia_modelo', type: 'varchar', length: 80, nullable: true })
  ia_modelo: string | null;

  @Column({ name: 'ia_solicitada_en', type: 'timestamptz', nullable: true })
  ia_solicitada_en: Date | null;

  /** Versión de la entrega que analizó la IA; sirve para avisar si quedó vieja. */
  @Column({ name: 'ia_entrega_version', type: 'int', nullable: true })
  ia_entrega_version: number | null;

  @Column({ name: 'ia_mensaje_error', type: 'text', nullable: true })
  ia_mensaje_error: string | null;

  /**
   * true cuando el docente ya resolvió la propuesta vigente (la aceptó o
   * puso su propia nota a partir de ella). Una propuesta resuelta no se puede
   * volver a aceptar ni descartar; solo se puede pedir una revisión nueva.
   */
  /** Desglose por criterio de la propuesta: evidencias encontradas, ausentes y no verificables. */
  @Column({ name: 'ia_detalle', type: 'jsonb', nullable: true })
  ia_detalle: DetalleIa | null;

  @Column({ name: 'ia_resuelta', type: 'boolean', default: false })
  ia_resuelta: boolean;

  @ManyToOne(() => EvaluacionGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'evaluacion_grupal_id' })
  evaluacion: Relation<EvaluacionGrupal>;

  @ManyToOne(() => EquipoGrupal, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'equipo_grupal_id' })
  equipo: Relation<EquipoGrupal>;
}
