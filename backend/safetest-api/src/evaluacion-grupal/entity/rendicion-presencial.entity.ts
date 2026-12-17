import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export type AlcanceRendicionPresencial = 'compartida' | 'individual';
export type EstadoRendicionPresencial = 'en_curso' | 'entregada' | 'cerrada';
export type EstadoCorreccionPresencial =
  | 'pendiente'
  | 'automatica'
  | 'revision'
  | 'ia_pendiente'
  | 'ia_procesando'
  | 'ia_lista'
  | 'ia_aceptada'
  | 'manual';

/** Un intento por equipo para preguntas compartidas y uno por estudiante para individuales. */
@Index('UX_rpg_compartida', ['evaluacion_grupal_id', 'equipo_grupal_id'], {
  unique: true,
  where: `"alcance" = 'compartida'`,
})
@Index(
  'UX_rpg_individual',
  ['evaluacion_grupal_id', 'equipo_grupal_id', 'estudiante_id'],
  { unique: true, where: `"alcance" = 'individual'` },
)
@Index('IX_rpg_vencimiento', ['estado', 'cerrada_en'])
@Entity('rendicion_presencial_grupal')
export class RendicionPresencialGrupal {
  @PrimaryGeneratedColumn({ name: 'rendicion_id', type: 'int' })
  rendicion_id: number;

  @Column({ name: 'evaluacion_grupal_id', type: 'int' })
  evaluacion_grupal_id: number;

  @Column({ name: 'equipo_grupal_id', type: 'int' })
  equipo_grupal_id: number;

  @Column({ name: 'estudiante_id', type: 'int', nullable: true })
  estudiante_id: number | null;

  @Column({ type: 'varchar', length: 12 })
  alcance: AlcanceRendicionPresencial;

  @Column({ type: 'varchar', length: 12, default: 'en_curso' })
  estado: EstadoRendicionPresencial;

  @CreateDateColumn({ name: 'iniciada_en', type: 'timestamptz' })
  iniciada_en: Date;

  @Column({ name: 'entregada_en', type: 'timestamptz', nullable: true })
  entregada_en: Date | null;

  @Column({ name: 'cerrada_en', type: 'timestamptz', nullable: true })
  cerrada_en: Date | null;
}

/** Una respuesta se guarda por asignación; la asignación distingue el alcance y propietario. */
@Index('UX_respuesta_presencial_asignacion', ['asignacion_id'], { unique: true })
@Index('IX_respuesta_presencial_estado', ['estado_correccion'])
@Entity('respuesta_presencial_grupal')
export class RespuestaPresencialGrupal {
  @PrimaryGeneratedColumn({ name: 'respuesta_id', type: 'int' })
  respuesta_id: number;

  @Column({ name: 'asignacion_id', type: 'int' })
  asignacion_id: number;

  /** Solo contiene respuestas del estudiante, nunca claves ni soluciones del snapshot. */
  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  contenido: Record<string, unknown>;

  @Column({ type: 'int', default: 1 })
  version: number;

  @Column({ name: 'actualizada_por_id', type: 'int', nullable: true })
  actualizada_por_id: number | null;

  @UpdateDateColumn({ name: 'actualizada_en', type: 'timestamptz' })
  actualizada_en: Date;

  @Column({
    name: 'puntaje_obtenido',
    type: 'numeric',
    precision: 8,
    scale: 2,
    nullable: true,
  })
  puntaje_obtenido: string | null;

  @Column({ name: 'detalle_puntaje', type: 'jsonb', nullable: true })
  detalle_puntaje: Record<string, unknown> | null;

  @Column({ type: 'text', nullable: true })
  retroalimentacion: string | null;

  @Column({ name: 'estado_correccion', type: 'varchar', length: 16, default: 'pendiente' })
  estado_correccion: EstadoCorreccionPresencial;

  /** Propuesta provisional del worker existente; nunca es una nota oficial por sí sola. */
  @Column({ name: 'ia_propuesta', type: 'jsonb', nullable: true })
  ia_propuesta: Record<string, unknown> | null;
}

/** Metadatos de fotos privadas. Los bytes se guardan en AlmacenImagenesRespuesta. */
@Index('IX_foto_respuesta_presencial', ['respuesta_id', 'letra'])
@Entity('respuesta_imagen_presencial_grupal')
export class RespuestaImagenPresencialGrupal {
  @Column({ name: 'imagen_id', type: 'uuid', primary: true })
  imagen_id: string;

  @Column({ name: 'respuesta_id', type: 'int' })
  respuesta_id: number;

  @Column({ type: 'varchar', length: 20 })
  letra: string;

  @Column({ type: 'varchar', length: 200, unique: true })
  clave: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 30 })
  mime_type: string;

  @Column({ type: 'int' })
  bytes: number;

  @CreateDateColumn({ name: 'creada_en', type: 'timestamptz' })
  creada_en: Date;
}
