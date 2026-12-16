'use client';

import { ROUTES } from '@/constants/routes';

import type { SeccionGrupal } from '../types';
import GuiaDocumento from './GuiaDocumento';
import MarcoEvaluacionGrupal from './MarcoEvaluacionGrupal';
import PestanaEquipos from './PestanaEquipos';
import PestanaPreguntas from './PestanaPreguntas';
import PiePaso from './PiePaso';
import ResultadosGrupal from './ResultadosGrupal';
import ResumenEvaluacionGrupal from './ResumenEvaluacionGrupal';
import SeccionFormulario from './SeccionFormulario';
import Alerta from '@/components/ui/Alerta';

/** Una página del flujo de evaluación grupal: el marco más el contenido de la sección. */
export default function SeccionEvaluacionGrupal({ id, seccion }: { id: number; seccion: SeccionGrupal }) {
    return (
        <MarcoEvaluacionGrupal id={id} actual={seccion}>
            {(evaluacion, actualizar) => {
                const borrador = evaluacion.estado === 'borrador';

                switch (seccion) {
                    case 'informacion':
                        return (
                            <SeccionFormulario
                                evaluacion={evaluacion}
                                secciones={['informacion']}
                                siguiente={ROUTES.docente.evaluacionGrupalSeccion(id, 'actividad')}
                                onCambio={actualizar}
                            />
                        );

                    case 'actividad':
                        return (
                            <div className="space-y-8">
                                <SeccionFormulario
                                    evaluacion={evaluacion}
                                    secciones={['actividad']}
                                    textoBoton="Guardar instrucciones"
                                    onCambio={actualizar}
                                />
                                <GuiaDocumento evaluacion={evaluacion} onCambio={actualizar} />
                                {evaluacion.modalidad !== 'documento' && (
                                    <section aria-label="Preguntas" className="space-y-3">
                                        <h2 className="text-base font-semibold">Preguntas</h2>
                                        <PestanaPreguntas evaluacion={evaluacion} onCambio={actualizar} />
                                    </section>
                                )}
                                {borrador && <PiePaso id={id} anterior="informacion" siguiente="equipos" />}
                            </div>
                        );

                    case 'equipos':
                        return (
                            <div className="space-y-6">
                                <PestanaEquipos evaluacion={evaluacion} onCambio={actualizar} />
                                {borrador && <PiePaso id={id} anterior="actividad" siguiente="configuracion" />}
                            </div>
                        );

                    case 'configuracion':
                        return (
                            <div className="space-y-6">
                                <SeccionFormulario
                                    evaluacion={evaluacion}
                                    secciones={['configuracion']}
                                    siguiente={ROUTES.docente.evaluacionGrupalSeccion(id, 'resumen')}
                                    onCambio={actualizar}
                                />
                                {borrador && <PiePaso id={id} anterior="equipos" siguiente="resumen" />}
                            </div>
                        );

                    case 'resumen':
                        return <ResumenEvaluacionGrupal evaluacion={evaluacion} onCambio={actualizar} />;

                    case 'resultados':
                        return borrador ? (
                            <Alerta tono="info" titulo="Todavía no hay resultados">
                                Publica la evaluación (paso «Resumen») para que los estudiantes trabajen y puedas revisar y calificar.
                            </Alerta>
                        ) : (
                            <ResultadosGrupal evaluacion={evaluacion} />
                        );
                }
            }}
        </MarcoEvaluacionGrupal>
    );
}
