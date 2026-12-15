'use client';

import { useState } from 'react';
import { Star } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader } from '@/components/ui/Card';
import { FORM_INPUT, FORM_PRIMARY } from '@/components/ui/form-styles';
import { cn } from '@/lib/utils';

import { estudianteGrupalService as servicio } from '../services/estudiante-grupal.service';
import type { EspacioTrabajo } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    espacio: EspacioTrabajo;
    soloLectura: boolean;
    onActualizar: (nuevo: EspacioTrabajo) => void;
}

export default function ValoracionesEquipo({ espacio, soloLectura, onActualizar }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const lista = espacio.valoraciones?.integrantes ?? [];
    const [puntajes, setPuntajes] = useState<Record<number, number>>(
        Object.fromEntries(lista.filter((i) => i.puntaje !== null).map((i) => [i.evaluado_id, i.puntaje as number])),
    );
    const [comentarios, setComentarios] = useState<Record<number, string>>(
        Object.fromEntries(lista.map((i) => [i.evaluado_id, i.comentario ?? ''])),
    );
    const [error, setError] = useState('');

    if (!espacio.valoraciones?.habilitada) return null;

    const guardar = async () => {
        if (lista.some((i) => !puntajes[i.evaluado_id])) {
            return setError('Valora a todos los integrantes, incluyéndote a ti.');
        }
        setError('');
        const nuevo = await ejecutar(
            () =>
                servicio.guardarValoraciones(
                    espacio.evaluacion.id,
                    lista.map((i) => ({
                        evaluado_id: i.evaluado_id,
                        puntaje: puntajes[i.evaluado_id],
                        comentario: comentarios[i.evaluado_id]?.trim() || null,
                    })),
                ),
            'No se pudieron guardar las valoraciones',
            'Valoraciones guardadas.',
        );
        if (nuevo) onActualizar(nuevo);
    };

    return (
        <Card className="space-y-4 p-5">
            <CardHeader
                titulo="Autoevaluación y valoración del equipo"
                descripcion="Valora el aporte de cada integrante, incluido el tuyo (1 = muy poco, 5 = excelente). Solo tu docente ve tus respuestas; sus compañeros no."
            />
            {error && <Alerta tono="error" titulo={error} />}

            <ul className="space-y-4">
                {lista.map((integrante) => (
                    <li key={integrante.evaluado_id} className="space-y-2">
                        <p className="text-sm font-medium">{integrante.soy_yo ? 'Tú (autoevaluación)' : integrante.nombre_completo}</p>
                        <div role="radiogroup" aria-label={`Valoración de ${integrante.nombre_completo}`} className="flex gap-1">
                            {[1, 2, 3, 4, 5].map((valor) => {
                                const activo = (puntajes[integrante.evaluado_id] ?? 0) >= valor;
                                return (
                                    <button
                                        key={valor}
                                        type="button"
                                        role="radio"
                                        aria-checked={puntajes[integrante.evaluado_id] === valor}
                                        aria-label={`${valor} de 5`}
                                        disabled={soloLectura}
                                        onClick={() => setPuntajes((p) => ({ ...p, [integrante.evaluado_id]: valor }))}
                                        className="rounded p-1 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed"
                                    >
                                        <Star className={cn('size-6', activo ? 'fill-amber-400 text-amber-500' : 'text-muted-foreground')} />
                                    </button>
                                );
                            })}
                        </div>
                        <input
                            className={FORM_INPUT}
                            maxLength={500}
                            placeholder="Comentario (opcional, solo lo ve tu docente)"
                            aria-label={`Comentario sobre ${integrante.nombre_completo}`}
                            value={comentarios[integrante.evaluado_id] ?? ''}
                            readOnly={soloLectura}
                            onChange={(e) => setComentarios((c) => ({ ...c, [integrante.evaluado_id]: e.target.value }))}
                        />
                    </li>
                ))}
            </ul>

            {soloLectura && (
                <p className="text-xs text-muted-foreground">
                    Tu valoración ya no se puede modificar (entregada o fuera de fecha).
                </p>
            )}
            {!soloLectura && (
                <div className="flex justify-end">
                    <button type="button" className={FORM_PRIMARY} disabled={ocupado} onClick={() => void guardar()}>
                        Guardar valoraciones
                    </button>
                </div>
            )}
        </Card>
    );
}
