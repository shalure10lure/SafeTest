'use client';

import { useRef, useState } from 'react';
import { CheckCircle2, Circle, Lock, Send } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import { Card, CardHeader } from '@/components/ui/Card';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_PRIMARY } from '@/components/ui/form-styles';

import { fechaHora } from '../formato';
import { descripcionEntregaFinal, partesEvaluacion } from '../mensajes';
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
    // Evita dobles clics y entregas concurrentes desde esta pantalla.
    const enCurso = useRef(false);
    const entregado = espacio.equipo?.entregado ?? null;
    const usaDocumento = espacio.evaluacion.modalidad !== 'preguntas';
    const usaPreguntas = espacio.evaluacion.modalidad !== 'documento';
    const partes = partesEvaluacion(espacio);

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
        if (enCurso.current) return;
        enCurso.current = true;
        try {
            // El diálogo sigue abierto («Procesando…») hasta que el servidor responda.
            const nuevo = await ejecutar(
                () => servicio.entregarTrabajo(espacio.evaluacion.id),
                'No se pudo entregar el trabajo',
                'Trabajo entregado. Tu equipo ya no puede modificarlo.',
            );
            setConfirmar(false);
            if (nuevo) {
                onActualizar(nuevo);
            } else {
                // Si otro integrante ya entregó, se refleja el mismo estado sin recargar la página.
                const actual = await servicio.obtener(espacio.evaluacion.id).catch(() => null);
                if (actual) onActualizar(actual);
            }
        } finally {
            enCurso.current = false;
        }
    };

    return (
        <Card className="space-y-4 border-primary/40 p-5">
            <CardHeader
                titulo="Entrega final del equipo"
                descripcion={descripcionEntregaFinal(partes)}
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
                onCancelar={() => !ocupado && setConfirmar(false)}
            >
                <p>
                    Esta entrega corresponde a <strong>todo el equipo{espacio.equipo ? ` (${espacio.equipo.nombre})` : ''}</strong>, no solo a ti.
                </p>
                <p>
                    Una vez entregada <strong>no podrá modificarse</strong>: nadie del equipo podrá cambiar las tareas, las respuestas del equipo
                    {usaDocumento ? ' ni el documento' : ''}. Si fue un error, solo tu docente puede reabrirla.
                </p>
                {sinResponder > 0 && (
                    <p className="mt-2 font-medium">Todavía hay {sinResponder} pregunta(s) sin responder.</p>
                )}
            </ConfirmDialog>
        </Card>
    );
}
