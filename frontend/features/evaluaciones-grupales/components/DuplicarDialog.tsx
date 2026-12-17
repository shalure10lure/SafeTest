'use client';

import { useState } from 'react';

import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_INPUT } from '@/components/ui/form-styles';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';
import { paralelosService } from '@/features/paralelos/services/paralelos.service';

import type { DatosDuplicacionGrupal } from '../types';

interface Props {
    abierto: boolean;
    tituloOriginal: string;
    paraleloActual: number;
    procesando: boolean;
    onConfirmar: (datos: DatosDuplicacionGrupal) => void;
    onCancelar: () => void;
}

/** Reutilizar una evaluación: se copia la configuración y las preguntas, no los equipos ni el trabajo. */
export default function DuplicarDialog({ abierto, tituloOriginal, paraleloActual, procesando, onConfirmar, onCancelar }: Props) {
    const { datos: paralelos } = useCargaPanel(() => paralelosService.getAll(), 'No se pudieron cargar tus paralelos');
    const [titulo, setTitulo] = useState(`Copia de ${tituloOriginal}`);
    const [paraleloId, setParaleloId] = useState(String(paraleloActual));

    return (
        <ConfirmDialog
            abierto={abierto}
            titulo="Reutilizar esta evaluación"
            textoConfirmar="Crear copia"
            procesando={procesando}
            onConfirmar={() => onConfirmar({ titulo: titulo.trim() || `Copia de ${tituloOriginal}`, paralelo_id: Number(paraleloId) })}
            onCancelar={onCancelar}
        >
            <p className="text-sm">
                Se copian las instrucciones, la rúbrica, las preguntas y el documento guía. <strong>No</strong> se copian los equipos, el trabajo de
                los estudiantes, las notas ni las fechas. La copia queda como borrador.
            </p>
            <label className="mt-3 block text-sm font-medium">
                Título de la copia
                <input className={`${FORM_INPUT} mt-1`} value={titulo} maxLength={200} onChange={(e) => setTitulo(e.target.value)} />
            </label>
            <label className="mt-3 block text-sm font-medium">
                Paralelo
                <select className={`${FORM_INPUT} mt-1`} value={paraleloId} onChange={(e) => setParaleloId(e.target.value)}>
                    {(paralelos ?? []).map((p) => (
                        <option key={p.paralelo_id} value={p.paralelo_id}>
                            {p.materia?.nombre ?? 'Materia'} — {p.nombre_paralelo}
                            {p.semestre ? ` (${p.semestre.gestion})` : ''}
                        </option>
                    ))}
                </select>
            </label>
        </ConfirmDialog>
    );
}
