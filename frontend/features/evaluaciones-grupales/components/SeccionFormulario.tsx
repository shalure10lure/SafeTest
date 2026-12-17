'use client';

import { useImperativeHandle, useRef, useState, type Ref } from 'react';

import Alerta from '@/components/ui/Alerta';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FORM_INPUT } from '@/components/ui/form-styles';

import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DatosEvaluacionGrupal, DetalleEvaluacionGrupal, GuardadoPaso } from '../types';
import { useAccion } from '../useAccion';
import FormularioEvaluacionGrupal, { type SeccionFormulario } from './FormularioEvaluacionGrupal';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    secciones: SeccionFormulario[];
    /** Texto del botón propio; solo se muestra si la evaluación ya está publicada. */
    textoBoton?: string;
    /** En borrador, el «Siguiente» del paso guarda a través de esta referencia. */
    ref?: Ref<GuardadoPaso>;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
}

/** Guarda una parte de la configuración. Si ya está publicada, avisa a los estudiantes. */
export default function SeccionFormulario({ evaluacion, secciones, textoBoton, ref, onCambio }: Props) {
    const formulario = useRef<{ validar: () => DatosEvaluacionGrupal | null }>(null);
    const contenedor = useRef<HTMLDivElement>(null);
    const { ocupado, ejecutar } = useAccion();
    const [pendientes, setPendientes] = useState<DatosEvaluacionGrupal | null>(null);
    const [aviso, setAviso] = useState('');
    const publicada = evaluacion.estado === 'publicada';

    const guardar = async (datos: DatosEvaluacionGrupal, notaAviso?: string) => {
        setPendientes(null);
        const nueva = await ejecutar(
            () => servicio.actualizar(evaluacion.id, { ...datos, aviso_docente: notaAviso?.trim() || undefined }),
            'No se pudieron guardar los cambios',
            publicada ? 'Cambios guardados. Los estudiantes verán un aviso.' : 'Cambios guardados.',
        );
        if (!nueva) return false;
        onCambio(nueva);
        setAviso('');
        return true;
    };

    useImperativeHandle(ref, () => ({
        guardar: async () => {
            const datos = formulario.current?.validar();
            if (datos) return guardar(datos);
            // El error se muestra arriba del formulario: se lleva la vista hasta él.
            contenedor.current?.scrollIntoView?.({ behavior: 'smooth' });
            return false;
        },
    }));

    return (
        <div ref={contenedor} className="space-y-5">
            {publicada && (
                <Alerta tono="aviso" titulo="Esta evaluación ya está publicada">
                    Puedes corregir detalles, pero los estudiantes verán un aviso con lo que cambió para que no se confundan.
                </Alerta>
            )}
            <FormularioEvaluacionGrupal
                ref={formulario}
                key={JSON.stringify([evaluacion.modalidad, evaluacion.titulo, secciones])}
                inicial={{
                    titulo: evaluacion.titulo,
                    descripcion: evaluacion.descripcion,
                    instrucciones: evaluacion.instrucciones,
                    rubrica: evaluacion.rubrica,
                    modalidad: evaluacion.modalidad,
                    modo_respuesta: evaluacion.modo_respuesta,
                    integrantes_por_equipo: evaluacion.integrantes_por_equipo,
                    ver_otros_equipos: evaluacion.ver_otros_equipos,
                    evaluacion_pares: evaluacion.evaluacion_pares,
                    ponderacion_grupal: evaluacion.ponderacion_grupal,
                    disponible_desde: evaluacion.disponible_desde,
                    disponible_hasta: evaluacion.disponible_hasta,
                }}
                secciones={secciones}
                textoBoton={publicada ? (textoBoton ?? 'Guardar cambios') : undefined}
                ocupado={ocupado}
                onGuardar={(datos) => (publicada ? setPendientes(datos) : void guardar(datos))}
            />

            <ConfirmDialog
                abierto={pendientes !== null}
                titulo="Avisar a los estudiantes"
                textoConfirmar="Guardar y avisar"
                procesando={ocupado}
                onConfirmar={() => pendientes && void guardar(pendientes, aviso)}
                onCancelar={() => setPendientes(null)}
            >
                <p>
                    Los estudiantes verán un aviso con lo que cambiaste (por ejemplo, las instrucciones o la nueva fecha límite) para que no se confundan
                    ni hagan otro trabajo.
                </p>
                <label className="mt-3 block text-sm font-medium">
                    Mensaje adicional <span className="font-normal text-muted-foreground">(opcional)</span>
                    <textarea
                        className={`${FORM_INPUT} mt-1 min-h-20`}
                        maxLength={400}
                        value={aviso}
                        placeholder="Ej.: Amplié la fecha límite un día."
                        onChange={(e) => setAviso(e.target.value)}
                    />
                </label>
            </ConfirmDialog>
        </div>
    );
}
