import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * Foto del procedimiento que el estudiante adjunta a un inciso.
 * El archivo vive en el almacén privado; aquí solo quedan sus metadatos.
 */
@Entity('respuesta_imagen')
export class RespuestaImagen {
  @PrimaryColumn({ name: 'imagen_id', type: 'uuid' })
  imagen_id: string;

  @Column({ name: 'estudiante_id', type: 'int' })
  estudiante_id: number;

  @Column({ name: 'examen_id', type: 'int' })
  examen_id: number;

  @Column({ name: 'pregunta_id', type: 'int' })
  pregunta_id: number;

  @Column({ type: 'varchar' })
  letra: string;

  /** Clave interna en el almacén; nunca se expone al cliente. */
  @Column({ type: 'varchar', length: 200 })
  clave: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 30 })
  mime_type: string;

  @Column({ type: 'int' })
  bytes: number;

  @Column({ name: 'creada_en', type: 'timestamptz', default: () => 'now()' })
  creada_en: Date;
}
