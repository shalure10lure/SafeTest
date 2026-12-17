'use client';

import { useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Download, FileText, Trash2, Upload } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader } from '@/components/ui/Card';
import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';

import { tamano } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal, GuardadoPaso } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
    /** En borrador, el «Siguiente» del paso sube el archivo elegido. */
    ref?: Ref<GuardadoPaso>;
}

const MAX_MB = 10;

/** Documento de apoyo del docente: enunciado, formato esperado, lecturas. */
export default function GuiaDocumento({ evaluacion, onCambio, ref }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const entrada = useRef<HTMLInputElement>(null);
    const [archivo, setArchivo] = useState<File | null>(null);
    const [error, setError] = useState('');
    const guia = evaluacion.guia;
    const publicada = evaluacion.estado === 'publicada';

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
        if (!archivo) return true;
        const nueva = await ejecutar(
            () => servicio.subirGuia(evaluacion.id, archivo),
            'No se pudo subir el documento',
            guia ? 'Documento guía reemplazado.' : 'Documento guía agregado.',
        );
        if (nueva) {
            setArchivo(null);
            if (entrada.current) entrada.current.value = '';
            onCambio(nueva);
        }
        return Boolean(nueva);
    };

    // Con un archivo rechazado no se avanza; sin archivo no hay nada que subir.
    useImperativeHandle(ref, () => ({ guardar: async () => (error ? false : subir()) }));

    const quitar = async () => {
        const nueva = await ejecutar(() => servicio.quitarGuia(evaluacion.id), 'No se pudo quitar el documento', 'Documento guía eliminado.');
        if (nueva) onCambio(nueva);
    };

    return (
        <Card className="space-y-4 p-5">
            <CardHeader
                titulo="Documento guía (opcional)"
                descripcion="Sube el enunciado, el formato esperado o una lectura en PDF, DOCX o TXT. Los estudiantes lo descargan y la IA lo usa como contexto al corregir."
            />
            {publicada && (
                <Alerta tono="aviso">Los estudiantes verán un aviso cuando agregues, reemplaces o quites el documento.</Alerta>
            )}
            {error && <Alerta tono="error" titulo={error} />}

            {guia ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3">
                    <div className="flex min-w-0 items-center gap-2 text-sm">
                        <FileText className="size-5 shrink-0 text-primary" aria-hidden="true" />
                        <div className="min-w-0">
                            <p className="truncate font-medium">{guia.nombre}</p>
                            <p className="text-xs text-muted-foreground">{tamano(guia.tamano_bytes)}</p>
                        </div>
                    </div>
                    <div className="flex gap-2">
                        <button
                            type="button"
                            className={FORM_SECONDARY}
                            onClick={() => void ejecutar(() => servicio.descargarGuia(evaluacion.id, guia.nombre), 'No se pudo descargar')}
                        >
                            <Download className="size-4" aria-hidden="true" /> Descargar
                        </button>
                        <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => void quitar()}>
                            <Trash2 className="size-4 text-destructive" aria-hidden="true" /> Quitar
                        </button>
                    </div>
                </div>
            ) : (
                <p className="text-sm text-muted-foreground">Todavía no hay documento guía.</p>
            )}

            <div className="space-y-3 border-t border-border pt-4">
                <label className="block text-sm font-medium">
                    {guia ? 'Reemplazar documento' : 'Subir documento'}
                    <input
                        ref={entrada}
                        type="file"
                        accept=".pdf,.docx,.txt"
                        className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-lg file:border file:border-border file:bg-card file:px-3 file:py-2 file:text-sm"
                        onChange={(e) => elegir(e.target.files?.[0] ?? null)}
                    />
                    <span className="mt-1 block text-xs font-normal text-muted-foreground">PDF, DOCX o TXT de hasta {MAX_MB} MB.</span>
                </label>
                {publicada ? (
                    <button type="button" className={FORM_PRIMARY} disabled={!archivo || ocupado} onClick={() => void subir()}>
                        <Upload className="size-4" aria-hidden="true" /> {ocupado ? 'Subiendo…' : guia ? 'Reemplazar' : 'Subir documento'}
                    </button>
                ) : (
                    archivo && <p className="text-sm text-muted-foreground">«{archivo.name}» se subirá al pulsar «Siguiente».</p>
                )}
            </div>
        </Card>
    );
}
