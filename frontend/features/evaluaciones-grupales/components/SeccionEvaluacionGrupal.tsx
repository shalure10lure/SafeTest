'use client';

import { useRef, useState } from 'react';

import type { GuardadoPaso, SeccionGrupal } from '../types';
import { EXAMEN_GRUPAL_PRESENCIAL_VISIBLE } from '../formato';
import GuiaDocumento from './GuiaDocumento';
import GuiaPaso from './GuiaPaso';
import MarcoEvaluacionGrupal from './MarcoEvaluacionGrupal';
import PestanaEquipos from './PestanaEquipos';
import PestanaPreguntas from './PestanaPreguntas';
import SeleccionPresencial from './SeleccionPresencial';
import SeguimientoPresencialDocente from './SeguimientoPresencialDocente';
import PiePaso from './PiePaso';
import ResultadosGrupal from './ResultadosGrupal';
import ResumenEvaluacionGrupal from './ResumenEvaluacionGrupal';
import SeccionFormulario from './SeccionFormulario';
import Alerta from '@/components/ui/Alerta';

/** Una página del flujo de evaluación grupal: el marco más el contenido de la sección. */
export default function SeccionEvaluacionGrupal({ id, seccion }: { id: number; seccion: SeccionGrupal }) {
    // Cada bloque con datos por guardar entrega su función «guardar» al pie del paso.
    const formulario = useRef<GuardadoPaso>(null);
    const preguntas = useRef<GuardadoPaso>(null);
    const guia = useRef<GuardadoPaso>(null);
    const seleccionPresencial = useRef<GuardadoPaso>(null);
    const [contenidoIaPendiente, setContenidoIaPendiente] = useState(false);
    const [modoPresencial, setModoPresencial] = useState(false);

    /** Guarda en orden y se detiene en el primer fallo. Los bloques ausentes se omiten. */
    const guardarPaso = async () => {
        if (modoPresencial) {
            return seleccionPresencial.current ? seleccionPresencial.current.guardar() : true;
        }
        for (const bloque of [formulario, preguntas, guia]) {
            if (bloque.current && !(await bloque.current.guardar())) return false;
        }
        return true;
    };

    return (
        <MarcoEvaluacionGrupal id={id} actual={seccion}>
            {(evaluacion, actualizar) => {
                const borrador = evaluacion.estado === 'borrador';

                switch (seccion) {
                    case 'informacion':
                        return (
                            <div className="space-y-5">
                                <SeccionFormulario
                                    evaluacion={evaluacion}
                                    ref={formulario}
                                    secciones={['informacion']}
                                    onCambio={actualizar}
                                />
                                {borrador && <PiePaso id={id} siguiente="actividad" guardar={guardarPaso} />}
                            </div>
                        );

                    case 'actividad':
                        return (
                            <div className="space-y-8">
                                {!modoPresencial && (
                                    <SeccionFormulario
                                        evaluacion={evaluacion}
                                        ref={formulario}
                                        secciones={['actividad']}
                                        textoBoton="Guardar instrucciones y rúbrica"
                                        onCambio={actualizar}
                                        onContenidoIaPendiente={setContenidoIaPendiente}
                                    />
                                )}
                                {!modoPresencial && evaluacion.modalidad !== 'preguntas' && (
                                    <GuiaDocumento ref={guia} evaluacion={evaluacion} onCambio={actualizar} />
                                )}
                                {EXAMEN_GRUPAL_PRESENCIAL_VISIBLE && evaluacion.modalidad === 'preguntas' && (
                                    <SeleccionPresencial
                                        ref={seleccionPresencial}
                                        evaluacion={evaluacion}
                                        onFormatoPresencial={setModoPresencial}
                                    />
                                )}
                                {!modoPresencial && evaluacion.modalidad !== 'documento' && (
                                    <section aria-label="Preguntas" className="space-y-3">
                                        <h2 className="text-base font-semibold">Preguntas</h2>
                                        <PestanaPreguntas
                                            ref={preguntas}
                                            evaluacion={evaluacion}
                                            contenidoIaPendiente={contenidoIaPendiente}
                                            onCambio={actualizar}
                                        />
                                    </section>
                                )}
                                {borrador && <PiePaso id={id} anterior="informacion" siguiente="equipos" guardar={guardarPaso} />}
                            </div>
                        );

                    case 'equipos':
                        return (
                            <div className="space-y-6">
                                {borrador && <GuiaPaso />}
                                <PestanaEquipos evaluacion={evaluacion} onCambio={actualizar} />
                                {borrador && <PiePaso id={id} anterior="actividad" siguiente="configuracion" />}
                            </div>
                        );

                    case 'configuracion':
                        return (
                            <div className="space-y-6">
                                <SeccionFormulario
                                    evaluacion={evaluacion}
                                    ref={formulario}
                                    secciones={['configuracion']}
                                    onCambio={actualizar}
                                />
                                {borrador && <PiePaso id={id} anterior="equipos" siguiente="resumen" guardar={guardarPaso} />}
                            </div>
                        );

                    case 'resumen':
                        return <ResumenEvaluacionGrupal evaluacion={evaluacion} onCambio={actualizar} />;

                    case 'resultados':
                        return borrador ? (
                            <Alerta tono="info" titulo="Todavía no hay resultados">
                                Publica la evaluación (paso «Resumen») para que los estudiantes trabajen y puedas revisar y calificar.
                            </Alerta>
                        ) : EXAMEN_GRUPAL_PRESENCIAL_VISIBLE && evaluacion.formato === 'presencial' ? (
                            <SeguimientoPresencialDocente evaluacionId={id} />
                        ) : (
                            <ResultadosGrupal evaluacion={evaluacion} />
                        );
                }
            }}
        </MarcoEvaluacionGrupal>
    );
}
