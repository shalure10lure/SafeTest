'use client';

import { useCallback, useEffect, useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';

import ImagenRecurso from '@/features/preguntas/components/ImagenRecurso';
import { mensajeDeError } from '../mensaje-error';
import CapturaCamara from './CapturaCamara';
import { fotosProcedimientoService, type FotoProcedimiento } from '../services/fotos-procedimiento.service';

const MAX_FOTOS = 3;

interface Props {
    examenId: number;
    preguntaId: number;
    letra: string;
}

/**
 * El estudiante adjunta hasta 3 fotos de su procedimiento. Las fotos se
 * guardan al instante (igual que las respuestas) y solo se pueden cambiar
 * mientras la rendición siga en curso.
 */
export default function FotoProcedimientoInciso({ examenId, preguntaId, letra }: Props) {
    const [fotos, setFotos] = useState<FotoProcedimiento[] | null>(null);
    const [subiendo, setSubiendo] = useState(false);
    const [error, setError] = useState('');
    const [camaraAbierta, setCamaraAbierta] = useState(false);

    useEffect(() => {
        let vigente = true;
        fotosProcedimientoService
            .listar(examenId, preguntaId, letra)
            .then((lista) => {
                if (vigente) setFotos(lista);
            })
            .catch(() => {
                if (vigente) {
                    setFotos([]);
                    setError('No se pudieron cargar tus fotos. Puedes intentar subirlas de nuevo.');
                }
            });
        return () => {
            vigente = false;
        };
    }, [examenId, preguntaId, letra]);

    const subir = useCallback(
        async (archivo: File | undefined) => {
            setCamaraAbierta(false);
            if (!archivo) return;
            setError('');
            setSubiendo(true);
            try {
                const nueva = await fotosProcedimientoService.subir(
                    examenId,
                    preguntaId,
                    letra,
                    archivo,
                );
                setFotos((actuales) => [...(actuales ?? []), nueva]);
            } catch (fallo) {
                setError(mensajeDeError(fallo, 'No se pudo subir la foto. Inténtalo de nuevo.'));
            } finally {
                setSubiendo(false);
            }
        },
        [examenId, preguntaId, letra],
    );

    async function quitar(imagenId: string) {
        setError('');
        try {
            await fotosProcedimientoService.eliminar(examenId, preguntaId, imagenId);
            setFotos((actuales) => (actuales ?? []).filter((f) => f.imagen_id !== imagenId));
        } catch (fallo) {
            setError(mensajeDeError(fallo, 'No se pudo eliminar la foto.'));
        }
    }

    const cantidad = fotos?.length ?? 0;
    const lleno = cantidad >= MAX_FOTOS;

    return (
        <div className="mt-4 rounded-lg border border-dashed border-border bg-muted/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <p className="text-sm font-semibold text-foreground">Foto de tu procedimiento</p>
                    <p className="text-xs text-muted-foreground">
                        Tu docente pide ver cómo resolviste. Toma hasta {MAX_FOTOS} fotos legibles
                        de tu hoja con la cámara ({cantidad}/{MAX_FOTOS}).
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => setCamaraAbierta(true)}
                    disabled={subiendo || lleno}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 bg-primary/10 px-4 text-sm font-medium text-primary transition-colors hover:bg-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {subiendo ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <Camera className="size-4" aria-hidden="true" />
                    )}
                    {subiendo ? 'Subiendo…' : lleno ? 'Límite alcanzado' : 'Tomar foto'}
                </button>
            </div>

            {error && (
                <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
                    {error}
                </p>
            )}

            {fotos === null ? (
                <p className="mt-3 text-xs text-muted-foreground">Cargando tus fotos…</p>
            ) : (
                fotos.length > 0 && (
                    <ul className="mt-3 grid gap-3 sm:grid-cols-3">
                        {fotos.map((foto, indice) => (
                            <li
                                key={foto.imagen_id}
                                className="overflow-hidden rounded-lg border border-border bg-card"
                            >
                                <ImagenRecurso
                                    nombre={`Foto ${indice + 1} de tu procedimiento`}
                                    cargarImagen={() =>
                                        fotosProcedimientoService.obtener(
                                            examenId,
                                            preguntaId,
                                            foto.imagen_id,
                                        )
                                    }
                                    claseImagen="h-36 w-full object-cover"
                                />
                                <div className="flex items-center justify-between px-3 py-2">
                                    <span className="text-xs text-muted-foreground">Foto {indice + 1}</span>
                                    <button
                                        type="button"
                                        onClick={() => void quitar(foto.imagen_id)}
                                        className="inline-flex items-center gap-1 text-xs font-medium text-destructive hover:underline"
                                    >
                                        <Trash2 className="size-3.5" aria-hidden="true" />
                                        Quitar
                                    </button>
                                </div>
                            </li>
                        ))}
                    </ul>
                )
            )}

            {camaraAbierta && (
                <CapturaCamara
                    onCapturar={(archivo) => void subir(archivo)}
                    onCerrar={() => setCamaraAbierta(false)}
                />
            )}
        </div>
    );
}
