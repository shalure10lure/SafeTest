'use client';

import { FORM_INPUT } from '@/components/ui/form-styles';

export const MOTIVO_MINIMO = 10;

interface Props {
    valor: string;
    onCambio: (valor: string) => void;
    mostrarError?: boolean;
    placeholder?: string;
}

/** Motivo obligatorio para corregir una evaluación ya publicada (queda registrado y se muestra a los estudiantes). */
export default function CampoMotivo({ valor, onCambio, mostrarError, placeholder }: Props) {
    const invalido = mostrarError && valor.trim().length < MOTIVO_MINIMO;
    return (
        <label className="mt-3 block text-sm font-medium">
            Motivo de la corrección <span className="font-normal text-destructive">(obligatorio, mínimo {MOTIVO_MINIMO} caracteres)</span>
            <textarea
                className={`${FORM_INPUT} mt-1 min-h-20`}
                maxLength={400}
                value={valor}
                aria-invalid={invalido || undefined}
                placeholder={placeholder ?? 'Ej.: Corregí un error en la fecha límite.'}
                onChange={(e) => onCambio(e.target.value)}
            />
            {invalido && <span className="mt-1 block text-xs text-destructive">Explica brevemente el motivo del cambio.</span>}
        </label>
    );
}
