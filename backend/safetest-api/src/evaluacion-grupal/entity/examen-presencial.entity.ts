import { Column, Entity, PrimaryColumn, PrimaryGeneratedColumn, Unique } from 'typeorm';

/** Cuántas preguntas de un tema (y dificultad) recibe el equipo o cada integrante. */
@Entity('criterio_grupal')
export class CriterioGrupal {
  @PrimaryGeneratedColumn({ name: 'criterio_grupal_id' })
  criterio_grupal_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @Column({ type: 'varchar', length: 12 })
  alcance: 'compartida' | 'individual';

  @Column({ name: 'tema_id', type: 'int' })
  tema_id: number;

  @Column({ type: 'varchar', length: 10, nullable: true })
  dificultad: string | null;

  @Column({ type: 'int' })
  cantidad: number;

  @Column({ type: 'numeric', precision: 8, scale: 2, nullable: true })
  puntaje: string | null;
}

/** Conjunto elegido por el docente en la selección manual. */
@Entity('seleccion_pregunta_grupal')
export class SeleccionPreguntaGrupal {
  @PrimaryColumn({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @PrimaryColumn({ name: 'pregunta_id', type: 'int' })
  pregunta_id: number;
}

/** Copia completa de una pregunta al publicar. No depende del banco. */
@Unique('UQ_spg_evaluacion_pregunta', ['evaluacion_grupal_id', 'pregunta_id'])
@Entity('snapshot_pregunta_grupal')
export class SnapshotPreguntaGrupal {
  @PrimaryGeneratedColumn({ name: 'snapshot_id' })
  snapshot_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  /** Referencia informativa: sin clave foránea a propósito. */
  @Column({ name: 'pregunta_id', type: 'int' })
  pregunta_id: number;

  /** Incluye soluciones: nunca enviar tal cual a un estudiante. */
  @Column({ type: 'jsonb' })
  contenido: Record<string, unknown>;
}

@Unique('UQ_apg_equipo_snapshot', ['equipo_grupal_id', 'snapshot_id'])
@Entity('asignacion_pregunta_grupal')
export class AsignacionPreguntaGrupal {
  @PrimaryGeneratedColumn({ name: 'asignacion_id' })
  asignacion_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @Column({ name: 'equipo_grupal_id', type: 'int' })
  equipo_grupal_id: number;

  /** null = compartida por todo el equipo. */
  @Column({ name: 'estudiante_id', type: 'int', nullable: true })
  estudiante_id: number | null;

  @Column({ name: 'snapshot_id', type: 'int' })
  snapshot_id: number;

  @Column({ type: 'int' })
  orden: number;

  /** Por asignación, para admitir puntajes distintos entre estudiantes. */
  @Column({ type: 'numeric', precision: 8, scale: 2 })
  puntaje: string;
}
