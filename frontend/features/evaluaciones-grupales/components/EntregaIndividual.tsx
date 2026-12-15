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
    fueraDeFecha: boolean;
    onActualizar: (nuevo: EspacioTrabajo) => void;
}

/** Cierre de la parte personal: respuestas individuales y valoración del equipo. */
export default function EntregaIndividual({ espacio, fueraDeFecha, onActualizar }: Props) {
    const { ocupado, ejecutar } = useAccion();
    const [confirmar, setConfirmar] = useState(false);
    const individual = espacio.individual;

    if (!individual?.aplica) return null;

    if (individual.entregada_en) {
        return (
            <Alerta tono="exito" titulo="Tu parte individual está entregada">
                <span className="flex items-start gap-2">
                    <Lock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <span>
                        La entregaste el {fechaHora(individual.entregada_en)}. Ya no puedes modificar tus respuestas individuales ni tu valoración del
                        equipo. Si fue un error, pide a tu docente que la reabra.
                    </span>
                </span>
            </Alerta>
        );
    }

    const individuales = (espacio.preguntas ?? []).filter((p) => p.modo_respuesta === 'individual');
    const sinResponder = individuales.filter((p) => (p.respuesta?.texto ?? '').trim() === '').length;
    const valoradas = (espacio.valoraciones?.integrantes ?? []).filter((i) => i.puntaje !== null).length;
    const totalValoraciones = espacio.valoraciones?.integrantes.length ?? 0;
    const pide = espacio.valoraciones?.habilitada ?? false;
    const valoracionCompleta = !pide || valoradas === totalValoraciones;

    const pasos = [
        ...(individuales.length > 0
            ? [{ ok: sinResponder === 0, texto: sinResponder === 0 ? 'Respondiste tus preguntas individuales' : `${sinResponder} pregunta(s) individual(es) sin responder` }]
            : []),
        ...(pide
            ? [{ ok: valoracionCompleta, texto: valoracionCompleta ? 'Valoraste a todo tu equipo' : `Valoraste a ${valoradas} de ${totalValoraciones} (guarda tus valoraciones)` }]
            : []),
    ];

    const entregar = async () => {
        setConfirmar(false);
        const nuevo = await ejecutar(
            () => servicio.entregarParteIndividual(espacio.evaluacion.id),
            'No se pudo entregar tu parte individual',
            'Parte individual entregada.',
        );
        if (nuevo) onActualizar(nuevo);
    };

    return (
        <Card className="space-y-4 border-primary/40 p-5">
            <CardHeader
                titulo="Entrega de tu parte individual"
                descripcion="Cierra tus respuestas individuales y tu valoración del equipo. Es una sola vez y no depende de lo que haga el resto del equipo."
            />
            <ul className="space-y-1.5">
                {pasos.map((paso) => (
                    <li key={paso.texto} className="flex items-center gap-2 text-sm">
                        {paso.ok ? <CheckCircle2 className="size-4 text-success" aria-label="Completo" /> : <Circle className="size-4 text-muted-foreground" aria-label="Pendiente" />}
                        {paso.texto}
                    </li>
                ))}
            </ul>
            <button type="button" className={FORM_PRIMARY} disabled={fueraDeFecha || !valoracionCompleta || ocupado} onClick={() => setConfirmar(true)}>
                <Send className="size-4" aria-hidden="true" /> Entregar mi parte individual
            </button>
            {!valoracionCompleta && <p className="text-xs text-muted-foreground">Primero guarda la valoración de todos los integrantes.</p>}

            <ConfirmDialog
                abierto={confirmar}
                titulo="¿Entregar tu parte individual?"
                textoConfirmar="Sí, entregar"
                procesando={ocupado}
                onConfirmar={() => void entregar()}
                onCancelar={() => setConfirmar(false)}
            >
                <p>Después ya no podrás modificar tus respuestas individuales ni tus valoraciones.</p>
                {sinResponder > 0 && <p className="mt-2 font-medium">Todavía tienes {sinResponder} pregunta(s) individual(es) sin responder.</p>}
            </ConfirmDialog>
        </Card>
    );
}
