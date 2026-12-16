'use client';

import { useEffect, useState } from 'react';

import ImagenRecurso from '@/features/preguntas/components/ImagenRecurso';
import { fotosProcedimientoService, type FotoProcedimiento } from '../services/fotos-procedimiento.service';

interface Props {
    examenId: number;
    estudianteId: number;
    preguntaId: number;
    letra: string;
}

/**
 * Fotos del procedimiento del estudiante junto a su respuesta. Si el inciso
 * no tiene fotos no muestra nada, así no ensucia las preguntas que no las piden.
 */
export default function FotosProcedimientoDocente({ examenId, estudianteId, preguntaId, letra }: Props) {
    const [fotos, setFotos] = useState<FotoProcedimiento[]>([]);
    const [ampliada, setAmpliada] = useState<string | null>(null);

    useEffect(() => {
        let vigente = true;
        fotosProcedimientoService
            .listarDelEstudiante(examenId, estudianteId, preguntaId, letra)
            .then((lista) => {
                if (vigente) setFotos(lista);
            })
            .catch(() => {
                if (vigente) setFotos([]);
            });
        return () => {
            vigente = false;
        };
    }, [examenId, estudianteId, preguntaId, letra]);

    if (fotos.length === 0) return null;

    const cargar = (imagenId: string) => () =>
        fotosProcedimientoService.obtenerDelEstudiante(examenId, estudianteId, preguntaId, imagenId);

    return (
        <div className="mt-3 border-t border-border pt-3">
            <p className="text-xs font-semibold text-muted-foreground">
                Foto del procedimiento ({fotos.length})
            </p>
            <ul className="mt-2 grid gap-3 sm:grid-cols-3">
                {fotos.map((foto, indice) => (
                    <li key={foto.imagen_id}>
                        <button
                            type="button"
                            onClick={() => setAmpliada(ampliada === foto.imagen_id ? null : foto.imagen_id)}
                            aria-expanded={ampliada === foto.imagen_id}
                            className="block w-full overflow-hidden rounded-lg border border-border focus-visible:outline-2 focus-visible:outline-ring"
                            title="Ampliar o reducir"
                        >
                            <ImagenRecurso
                                nombre={`Foto ${indice + 1} del procedimiento`}
                                cargarImagen={cargar(foto.imagen_id)}
                                claseImagen="h-32 w-full object-cover"
                            />
                        </button>
                    </li>
                ))}
            </ul>

            {ampliada && (
                <div className="mt-3 overflow-auto rounded-lg border border-border bg-card p-2">
                    <ImagenRecurso
                        nombre="Foto ampliada del procedimiento"
                        cargarImagen={cargar(ampliada)}
                        claseImagen="mx-auto max-h-[80vh] max-w-full"
                    />
                </div>
            )}
        </div>
    );
}
