'use client';

import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader } from '@/components/ui/Card';
import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';

import { fechaHora, tamano } from '../formato';
import { estudianteGrupalService as servicio } from '../services/estudiante-grupal.service';
import type { EspacioTrabajo } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    espacio: EspacioTrabajo;
    soloLectura: boolean;
    onActualizar: (nuevo: EspacioTrabajo) => void;
}

const MAX_MB = 10;

export default function EntregaEquipo({ espacio, soloLectura, onActualizar }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const entrada = useRef<HTMLInputElement>(null);
    const [archivo, setArchivo] = useState<File | null>(null);
    const [error, setError] = useState('');
    const entrega = espacio.entrega ?? null;
    const equipoId = espacio.equipo?.id;

    const elegir = (nuevo: File | null) => {
        setError('');
        if (nuevo && nuevo.size > MAX_MB * 1024 * 1024) {
            setArchivo(null);
            return setError(`El archivo supera los ${MAX_MB} MB.`);
        }
        if (nuevo && !/\.(pdf|docx|txt)$/i.test(nuevo.name)) {
            setArchivo(null);
            return setError('Solo se aceptan archivos PDF, DOCX o TXT.');
        }
        setArchivo(nuevo);
    };

    const subir = async () => {
        if (!archivo) return;
        const nuevo = await ejecutar(
            () => servicio.subirEntrega(espacio.evaluacion.id, archivo),
            'No se pudo entregar el documento',
            entrega ? 'Entrega reemplazada.' : 'Documento entregado.',
        );
        if (nuevo) {
            setArchivo(null);
            if (entrada.current) entrada.current.value = '';
            onActualizar(nuevo);
        }
    };

    return (
        <Card className="space-y-4 p-5">
            <CardHeader
                titulo="Entrega del equipo"
                descripcion="Se registra una sola entrega oficial por equipo. Cualquier integrante puede subirla o reemplazarla antes de la fecha límite."
            />

            {entrega ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
                    <div className="min-w-0 text-sm">
                        <p className="truncate font-medium">{entrega.nombre_archivo}</p>
                        <p className="text-xs text-muted-foreground">
                            {tamano(entrega.tamano_bytes)} · {fechaHora(entrega.entregado_en)}
                            {entrega.entregado_por ? ` · subido por ${entrega.entregado_por}` : ''}
                        </p>
                    </div>
                    {equipoId !== undefined && (
                        <button
                            type="button"
                            className={FORM_SECONDARY}
                            onClick={() => void ejecutar(() => servicio.descargarEntrega(espacio.evaluacion.id, equipoId, entrega.nombre_archivo), 'No se pudo descargar')}
                        >
                            <Download className="size-4" aria-hidden="true" /> Descargar
                        </button>
                    )}
                </div>
            ) : (
                <Alerta tono="aviso" titulo="Todavía no entregaron el documento" />
            )}

            {!soloLectura && (
                <div className="space-y-3 border-t border-border pt-4">
                    {error && <Alerta tono="error" titulo={error} />}
                    <label className="block text-sm font-medium">
                        {entrega ? 'Reemplazar el documento' : 'Subir el documento final'}
                        <input
                            ref={entrada}
                            type="file"
                            accept=".pdf,.docx,.txt"
                            className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-border file:bg-card file:px-3 file:py-2 file:text-sm"
                            onChange={(e) => elegir(e.target.files?.[0] ?? null)}
                        />
                        <span className="mt-1 block text-xs font-normal text-muted-foreground">PDF, DOCX o TXT de hasta {MAX_MB} MB.</span>
                    </label>
                    <button type="button" className={FORM_PRIMARY} disabled={!archivo || ocupado} onClick={() => void subir()}>
                        <Upload className="size-4" aria-hidden="true" /> {ocupado ? 'Subiendo…' : entrega ? 'Reemplazar entrega' : 'Entregar'}
                    </button>
                </div>
            )}
        </Card>
    );
}
