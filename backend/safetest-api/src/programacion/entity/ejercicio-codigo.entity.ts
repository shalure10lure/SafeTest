import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { Relation } from 'typeorm';
import { Inciso } from '../../inciso/entity/inciso.entity';
import type { LenguajeCodigo } from '../configuracion-codigo';

@Entity('ejercicio_codigo')
@Unique('UQ_ejercicio_codigo_inciso', ['pregunta_id', 'letra'])
@Check('CHK_ejercicio_codigo_lenguajes', `cardinality("lenguajes_permitidos") BETWEEN 1 AND 2 AND "lenguajes_permitidos" <@ ARRAY['python3','cpp']::text[] AND array_position("lenguajes_permitidos", NULL) IS NULL AND (cardinality("lenguajes_permitidos") = 1 OR "lenguajes_permitidos"[1] <> "lenguajes_permitidos"[2])`)
@Check('CHK_ejercicio_codigo_inicial', `jsonb_typeof("codigo_inicial") = 'object'`)
export class EjercicioCodigo {
  @PrimaryGeneratedColumn({ primaryKeyConstraintName: 'PK_ejercicio_codigo' })
  ejercicio_id: number;

  @Column({ type: 'int' })
  pregunta_id: number;

  @Column({ type: 'varchar' })
  letra: string;

  @Column({ type: 'text', array: true })
  lenguajes_permitidos: LenguajeCodigo[];

  @Column({ type: 'jsonb', default: () => "'{}'::jsonb" })
  codigo_inicial: Partial<Record<LenguajeCodigo, string>>;

  @ManyToOne(() => Inciso, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn([
    { name: 'pregunta_id', referencedColumnName: 'pregunta_id', foreignKeyConstraintName: 'FK_ejercicio_codigo_inciso' },
    { name: 'letra', referencedColumnName: 'letra', foreignKeyConstraintName: 'FK_ejercicio_codigo_inciso' },
  ])
  inciso: Relation<Inciso>;
}
