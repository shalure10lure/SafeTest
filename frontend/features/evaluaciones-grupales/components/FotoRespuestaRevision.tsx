'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';

import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';

export default function FotoRespuestaRevision({
    evaluacionId,
    respuestaId,
    imagenId,
}: {
    evaluacionId: number;
    respuestaId: number;
    imagenId: string;
}) {
    const [url, setUrl] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        let cancelado = false;
        let objetoUrl = '';
        void servicio.cargarFotoRespuestaPresencial(evaluacionId, respuestaId, imagenId)
            .then((cargada) => {
                if (cancelado) {
                    URL.revokeObjectURL(cargada);
                    return;
                }
                objetoUrl = cargada;
                setUrl(cargada);
                setError('');
            })
            .catch(() => {
                if (!cancelado) setError('No se pudo cargar esta foto de respuesta.');
            });
        return () => {
            cancelado = true;
            if (objetoUrl) URL.revokeObjectURL(objetoUrl);
        };
    }, [evaluacionId, imagenId, respuestaId]);

    if (error) return <p className="text-xs text-destructive">{error}</p>;
    if (!url) return <p className="text-xs text-muted-foreground">Cargando foto de respuesta…</p>;
    return (
        <Image
            src={url}
            alt="Fotografía del procedimiento del estudiante"
            className="max-h-96 rounded-md border border-border object-contain"
            width={960}
            height={720}
            unoptimized
        />
    );
}
