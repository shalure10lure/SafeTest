'use client';

import { useImperativeHandle, useRef, useState, type Ref } from 'react';

import Alerta from '@/components/ui/Alerta';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DatosEvaluacionGrupal, DetalleEvaluacionGrupal, GuardadoPaso } from '../types';
import { useAccion } from '../useAccion';
import CampoMotivo, { MOTIVO_MINIMO } from './CampoMotivo';
import FormularioEvaluacionGrupal, { type SeccionFormulario } from './FormularioEvaluacionGrupal';

interface Props {
    evaluacion: DetalleEvaluacionGrupal;
    secciones: SeccionFormulario[];
    /** Texto del botón propio; solo se muestra si la evaluación ya está publicada. */
    textoBoton?: string;
    /** En borrador, el «Siguiente» del paso guarda a través de esta referencia. */
    ref?: Ref<GuardadoPaso>;
    onCambio: (nueva: DetalleEvaluacionGrupal) => void;
    onContenidoIaPendiente?: (pendiente: boolean) => void;
}

/** Guarda una parte de la configuración. Si ya está publicada, avisa a los estudiantes. */
export default function SeccionFormulario({
    evaluacion,
    secciones,
    textoBoton,
    ref,
    onCambio,
    onContenidoIaPendiente,
}: Props) {
    const formulario = useRef<{ validar: () => DatosEvaluacionGrupal | null }>(null);
    const contenedor = useRef<HTMLDivElement>(null);
    const { ocupado, ejecutar } = useAccion();
    const [pendientes, setPendientes] = useState<DatosEvaluacionGrupal | null>(null);
    const [aviso, setAviso] = useState('');
    const [intento, setIntento] = useState(false);
    const [contenidoIaPendiente, setContenidoIaPendiente] = useState(false);
    const publicada = evaluacion.estado === 'publicada';

    const guardar = async (datos: DatosEvaluacionGrupal, notaAviso?: string) => {
        setPendientes(null);
        setIntento(false);
        const nueva = await ejecutar(
            () => servicio.actualizar(evaluacion.id, { ...datos, motivo_correccion: notaAviso?.trim() || undefined }),
            'No se pudieron guardar los cambios',
            publicada ? 'Cambios guardados. Los estudiantes verán un aviso.' : 'Cambios guardados.',
        );
        if (!nueva) return false;
        onCambio(nueva);
        if (secciones.includes('actividad')) {
            setContenidoIaPendiente(false);
            onContenidoIaPendiente?.(false);
        }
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
                    Solo puedes corregir detalles indicando el motivo. Los estudiantes verán un aviso con lo que cambió y el cambio queda registrado.
                </Alerta>
            )}
            {secciones.includes('actividad') && (
                <Alerta
                    tono={contenidoIaPendiente ? 'aviso' : 'exito'}
                    titulo={
                        contenidoIaPendiente
                            ? 'Instrucciones o rúbrica modificadas sin guardar'
                            : 'Contenido confirmado por el servidor'
                    }
                >
                    {contenidoIaPendiente
                        ? 'Guarda las instrucciones y la rúbrica antes de generar preguntas con IA.'
                        : 'Las instrucciones y la rúbrica mostradas corresponden a la última versión recibida del servidor.'}
                </Alerta>
            )}
            <FormularioEvaluacionGrupal
                ref={formulario}
                key={JSON.stringify([
                    evaluacion.modalidad,
                    evaluacion.titulo,
                    evaluacion.instrucciones,
                    evaluacion.rubrica,
                    secciones,
                ])}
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
                textoBoton={publicada ? (textoBoton ?? 'Guardar cambios') : textoBoton}
                ocupado={ocupado}
                onContenidoIaEdicion={() => {
                    if (secciones.includes('actividad')) {
                        setContenidoIaPendiente(true);
                        onContenidoIaPendiente?.(true);
                    }
                }}
                onGuardar={(datos) => (publicada ? setPendientes(datos) : void guardar(datos))}
            />

            <ConfirmDialog
                abierto={pendientes !== null}
                titulo="Corregir evaluación publicada"
                textoConfirmar="Confirmar corrección"
                procesando={ocupado}
                onConfirmar={() => {
                    if (!pendientes) return;
                    if (aviso.trim().length < MOTIVO_MINIMO) return setIntento(true);
                    void guardar(pendientes, aviso);
                }}
                onCancelar={() => {
                    setPendientes(null);
                    setIntento(false);
                }}
            >
                <p>
                    Los estudiantes recibirán un aviso con los campos que cambiaste y el motivo. Esta corrección quedará registrada. Si la evaluación
                    ya está cerrada, solo se pueden modificar las fechas.
                </p>
                <CampoMotivo valor={aviso} onCambio={setAviso} mostrarError={intento} />
            </ConfirmDialog>
        </div>
    );
}
