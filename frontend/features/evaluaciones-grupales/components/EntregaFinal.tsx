'use client';

import { useState } from 'react';
import { CheckCircle2, Circle, Lock, Send } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_PRIMARY } from '@/components/ui/form-styles';

import { fechaHora } from '../formato';
import { estudianteGrupalService as servicio } from '../services/estudiante-grupal.service';
import type { EspacioTrabajo } from '../types';
import { useAccion } from '../useAccion';

interface Props {
    espacio: EspacioTrabajo;
    /** La actividad no está abierta (próxima o cerrada). */
    fueraDeFecha: boolean;
    onActualizar: (nuevo: EspacioTrabajo) => void;
}

/** Cierre del trabajo: tras entregar, el equipo ya no puede editar nada. */
export default function EntregaFinal({ espacio, fueraDeFecha, onActualizar }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [confirmar, setConfirmar] = useState(false);
    const entregado = espacio.equipo?.entregado ?? null;
    const usaDocumento = espacio.evaluacion.modalidad !== 'preguntas';
    const usaPreguntas = espacio.evaluacion.modalidad !== 'documento';

    if (entregado) {
        return (
            <Alerta tono="exito" titulo="Trabajo entregado">
                <span className="flex items-start gap-2">
                    <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                        Tu equipo entregó el {fechaHora(entregado.en)}
                        {entregado.por ? ` (lo hizo ${entregado.por})` : ''}. El trabajo del equipo quedó bloqueado: ya no se pueden editar tareas,
                        respuestas del equipo ni documento. Si fue un error, pide a tu docente que reabra la entrega.
                    </span>
                </span>
            </Alerta>
        );
    }

    const documentoSubido = Boolean(espacio.entrega);
    const respondidas = (espacio.preguntas ?? []).filter((p) => (p.respuesta?.texto ?? '').trim() !== '').length;
    const totalPreguntas = espacio.preguntas?.length ?? 0;
    const sinResponder = totalPreguntas - respondidas;
    const puedeEntregar = !fueraDeFecha && (!usaDocumento || documentoSubido);

    const pasos = [
        ...(usaDocumento ? [{ ok: documentoSubido, texto: documentoSubido ? 'Documento subido' : 'Falta subir el documento del equipo' }] : []),
        ...(usaPreguntas
            ? [{ ok: sinResponder === 0, texto: sinResponder === 0 ? 'Todas tus preguntas tienen respuesta' : `${sinResponder} pregunta(s) sin responder` }]
            : []),
    ];

    const entregar = async () => {
        setConfirmar(false);
        const nuevo = await ejecutar(
            () => servicio.entregarTrabajo(espacio.evaluacion.id),
            'No se pudo entregar el trabajo',
            'Trabajo entregado. Tu equipo ya no puede modificarlo.',
        );
        if (nuevo) onActualizar(nuevo);
    };

    return (
        <Card className="space-y-4 border-primary/40 p-5">
            <CardHeader
                titulo="Entrega final del equipo"
                descripcion="Cuando el trabajo del equipo esté listo, cualquier integrante lo entrega por todos. Es una sola vez. Tus respuestas individuales y tu valoración se entregan aparte."
            />
            <ul className="space-y-1.5">
                {pasos.map((paso) => (
                    <li key={paso.texto} className="flex items-center gap-2 text-sm">
                        {paso.ok ? (
                            <CheckCircle2 className="size-4 text-success" aria-label="Completo" />
                        ) : (
                            <Circle className="size-4 text-muted-foreground" aria-label="Pendiente" />
                        )}
                        {paso.texto}
                    </li>
                ))}
            </ul>
            <button type="button" className={FORM_PRIMARY} disabled={!puedeEntregar || ocupado} onClick={() => setConfirmar(true)}>
                <Send className="size-4" aria-hidden="true" /> Entregar trabajo final
            </button>

            <ConfirmDialog
                abierto={confirmar}
                titulo="¿Entregar el trabajo final?"
                textoConfirmar="Sí, entregar"
                procesando={ocupado}
                onConfirmar={() => void entregar()}
                onCancelar={() => setConfirmar(false)}
            >
                <p>Después de entregar, nadie de tu equipo podrá modificar las tareas, las respuestas ni el documento.</p>
                {sinResponder > 0 && (
                    <p className="mt-2 font-medium">Todavía hay {sinResponder} pregunta(s) sin responder.</p>
                )}
            </ConfirmDialog>
        </Card>
    );
}
