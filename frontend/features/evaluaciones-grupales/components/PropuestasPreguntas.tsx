'use client';

import { useState } from 'react';

import { Card } from '@/components/ui/Card';
import { FORM_INPUT, FORM_SECONDARY } from '@/components/ui/form-styles';

import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import { useAccion } from '../useAccion';

interface Props {
    evaluacionId: number;
    lleno: boolean;
    onAgregar: (enunciado: string) => void;
}

export default function PropuestasPreguntas({ evaluacionId, lleno, onAgregar }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [propuestas, setPropuestas] = useState<{ enunciado: string; sin_evidencia: boolean }[]>([]);
    const [banco, setBanco] = useState<{ id: number; enunciado: string }[] | null>(null);
    const [buscar, setBuscar] = useState('');

    const generar = async () => {
        const nuevas = await ejecutar(() => servicio.generarPreguntas(evaluacionId, 3), 'No se pudieron generar preguntas', 'Revisa las propuestas antes de aceptarlas.');
        if (nuevas) setPropuestas(nuevas);
    };
    const consultar = async () => {
        const lista = await ejecutar(() => servicio.bancoPreguntas(evaluacionId, buscar), 'No se pudo consultar el banco', 'Banco consultado.');
        if (lista) setBanco(lista);
    };
    const quitar = (indice: number) => setPropuestas((l) => l.filter((_, i) => i !== indice));

    return (
        <Card className="space-y-3 p-4">
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => void generar()}>
                    {ocupado ? 'Procesando…' : 'Generar 3 preguntas con IA'}
                </button>
                <span className="text-xs text-muted-foreground">Usa las instrucciones y la guía ya guardadas.</span>
            </div>
            {propuestas.map((p, i) => (
                <div key={i} className="space-y-2 rounded-lg border border-dashed border-border p-3">
                    {p.sin_evidencia && <p className="text-xs text-destructive">Sin respaldo claro en el material: revísala.</p>}
                    <textarea
                        className={`${FORM_INPUT} min-h-20`}
                        maxLength={4000}
                        aria-label={`Propuesta ${i + 1}`}
                        value={p.enunciado}
                        onChange={(e) => setPropuestas((l) => l.map((x, j) => (j === i ? { ...x, enunciado: e.target.value } : x)))}
                    />
                    <div className="flex gap-2">
                        <button type="button" className={FORM_SECONDARY} disabled={lleno || !p.enunciado.trim()} onClick={() => { onAgregar(p.enunciado); quitar(i); }}>
                            Aceptar
                        </button>
                        <button type="button" className={FORM_SECONDARY} onClick={() => quitar(i)}>Eliminar</button>
                    </div>
                </div>
            ))}
            <div className="flex flex-wrap gap-2">
                <input className={`${FORM_INPUT} flex-1`} value={buscar} placeholder="Buscar en el banco" aria-label="Buscar en el banco" onChange={(e) => setBuscar(e.target.value)} />
                <button type="button" className={FORM_SECONDARY} disabled={ocupado} onClick={() => void consultar()}>Ver banco</button>
            </div>
            {banco?.length === 0 && <p className="text-sm text-muted-foreground">No hay preguntas abiertas compatibles en esta materia.</p>}
            <ul className="max-h-72 space-y-2 overflow-y-auto">
                {banco?.map((q) => (
                    <li key={q.id} className="flex items-start justify-between gap-2 text-sm">
                        <span className="whitespace-pre-line">{q.enunciado}</span>
                        <button type="button" className={FORM_SECONDARY} disabled={lleno} onClick={() => { onAgregar(q.enunciado); setBanco((l) => l?.filter((x) => x.id !== q.id) ?? null); }}>
                            Agregar
                        </button>
                    </li>
                ))}
            </ul>
        </Card>
    );
}
