import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Relation } from 'typeorm';
import { RespuestaInciso } from '../../respuestainciso/entity/respuestainciso.entity';
import type { DatosEntregaCodigo, MotivoEntregaCodigo } from '../entrega-codigo';
import type { BorradorCodigo } from '../borrador-codigo';
import type { ConfiguracionCodigo } from '../configuracion-codigo';
import type { CasoCorregidoCodigo, MotivoWorkerCodigo } from '../correccion-codigo';

@Entity('entrega_codigo')
@Index('IDX_entrega_codigo_pendientes', ['estado', 'entregado_en'])
@Check('CHK_entrega_codigo_estado', `("estado" IN ('pendiente','procesando','calificada') AND "motivo" IS NULL AND "configuracion" IS NOT NULL AND "puntaje_max" IS NOT NULL) OR ("estado" = 'requiere_revision' AND "motivo" IS NOT NULL)`)
@Check('CHK_entrega_codigo_lease', `("estado" = 'procesando' AND "lease_token" IS NOT NULL AND "lease_hasta" IS NOT NULL) OR ("estado" <> 'procesando' AND "lease_token" IS NULL AND "lease_hasta" IS NULL)`)
@Check('CHK_entrega_codigo_progreso', `jsonb_typeof("resultados") = 'array' AND jsonb_array_length("resultados") <= 10 AND "intentos" BETWEEN 0 AND 3 AND (("estado" = 'calificada' AND "porcentaje" IS NOT NULL AND "porcentaje" BETWEEN 0 AND 100 AND "calificado_en" IS NOT NULL) OR ("estado" <> 'calificada' AND "porcentaje" IS NULL AND "calificado_en" IS NULL))`)
@Check('CHK_entrega_codigo_maximo', '"puntaje_max" IS NULL OR "puntaje_max" > 0')
export class EntregaCodigo {
  @PrimaryColumn({ type: 'int', primaryKeyConstraintName: 'PK_entrega_codigo' })
  estudiante_id: number;
  @PrimaryColumn({ type: 'int', primaryKeyConstraintName: 'PK_entrega_codigo' })
  examen_id: number;
  @PrimaryColumn({ type: 'int', primaryKeyConstraintName: 'PK_entrega_codigo' })
  pregunta_id: number;
  @PrimaryColumn({ type: 'varchar', primaryKeyConstraintName: 'PK_entrega_codigo' })
  letra: string;

  @Column({ type: 'jsonb', nullable: true, select: false })
  borrador: BorradorCodigo | null;
  // Incluye casos ocultos. No exponer en controladores o respuestas HTTP.
  @Column({ type: 'jsonb', nullable: true, select: false })
  configuracion: ConfiguracionCodigo | null;
  @Column({ type: 'numeric', nullable: true })
  puntaje_max: string | null;
  @Column({ type: 'varchar', default: 'pendiente' })
  estado: DatosEntregaCodigo['estado'] | 'procesando' | 'calificada';
  @Column({ type: 'varchar', nullable: true })
  motivo: MotivoEntregaCodigo | MotivoWorkerCodigo | null;
  @Column({ type: 'timestamptz', default: () => 'now()' })
  entregado_en: Date;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb", select: false })
  resultados: CasoCorregidoCodigo[];
  @Column({ type: 'int', default: 0 })
  intentos: number;
  @Column({ type: 'timestamptz', default: () => 'now()' })
  siguiente_intento_en: Date;
  @Column({ type: 'uuid', nullable: true, select: false })
  lease_token: string | null;
  @Column({ type: 'timestamptz', nullable: true })
  lease_hasta: Date | null;
  @Column({ type: 'int', nullable: true })
  porcentaje: number | null;
  @Column({ type: 'timestamptz', nullable: true })
  calificado_en: Date | null;

  @ManyToOne(() => RespuestaInciso, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn([
    { name: 'estudiante_id', referencedColumnName: 'estudiante_id', foreignKeyConstraintName: 'FK_entrega_codigo_respuesta' },
    { name: 'examen_id', referencedColumnName: 'examen_id', foreignKeyConstraintName: 'FK_entrega_codigo_respuesta' },
    { name: 'pregunta_id', referencedColumnName: 'pregunta_id', foreignKeyConstraintName: 'FK_entrega_codigo_respuesta' },
    { name: 'letra', referencedColumnName: 'letra', foreignKeyConstraintName: 'FK_entrega_codigo_respuesta' },
  ])
  respuesta: Relation<RespuestaInciso>;
}
