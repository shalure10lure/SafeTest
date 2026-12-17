'use client';

import { Card, CardHeader } from '@/components/ui/Card';

import { nota } from '../formato';
import { evaluacionesGrupalesService as servicio } from '../services/evaluaciones-grupales.service';
import type { DetalleEvaluacionGrupal } from '../types';
import TextoMarkdown from './TextoMarkdown';
import { useCargaPanel } from '@/features/estudiante-panel/useCargaPanel';

/** Lo que está guardado en el servidor: textos, preguntas y equipos. */
export default function ContenidoGuardado({ evaluacion }: { evaluacion: DetalleEvaluacionGrupal }) {
    const { datos: listado, error } = useCargaPanel(
        () => servicio.equipos(evaluacion.id),
        'No se pudieron cargar los equipos',
        evaluacion.id,
    );
    const textos = [
        ['Título', evaluacion.titulo],
        ['Descripción', evaluacion.descripcion],
        ['Instrucciones', evaluacion.instrucciones],
        ['Rúbrica', evaluacion.modalidad === 'preguntas' ? null : evaluacion.rubrica],
    ];

    return (
        <Card className="space-y-4 p-4 sm:p-5">
            <CardHeader titulo="Contenido guardado" />
            {textos.map(([etiqueta, texto]) =>
                texto ? (
                    <div key={etiqueta}>
                        <h3 className="text-sm font-semibold">{etiqueta}</h3>
                        {etiqueta === 'Instrucciones' || etiqueta === 'Rúbrica' ? (
                            <TextoMarkdown texto={texto} className="text-muted-foreground" />
                        ) : (
                            <p className="whitespace-pre-line text-sm text-muted-foreground">{texto}</p>
                        )}
                    </div>
                ) : null,
            )}
            {evaluacion.modalidad !== 'documento' && evaluacion.preguntas.length > 0 && (
                <div>
                    <h3 className="text-sm font-semibold">Preguntas</h3>
                    <ol className="list-decimal space-y-1 pl-5 text-sm">
                        {evaluacion.preguntas.map((p) => (
                            <li key={p.id}>
                                {p.enunciado}{' '}
                                <span className="text-muted-foreground">
                                    ({nota(p.puntaje)} pts · {p.modo_respuesta === 'individual' ? 'individual' : 'del equipo'})
                                </span>
                            </li>
                        ))}
                    </ol>
                </div>
            )}
            <div>
                <h3 className="text-sm font-semibold">Equipos</h3>
                {error && <p className="text-sm text-destructive">{error}</p>}
                {!listado && !error && <p className="text-sm">Cargando…</p>}
                {listado && (
                    <ul className="space-y-1 text-sm">
                        {listado.equipos.map((eq) => (
                            <li key={eq.id}>
                                <strong>{eq.nombre}:</strong>{' '}
                                {eq.integrantes.map((i) => i.nombre_completo).join(', ') || 'sin integrantes'}
                            </li>
                        ))}
                        <li className="text-muted-foreground">Estudiantes sin equipo: {listado.sin_equipo.length}</li>
                    </ul>
                )}
            </div>
        </Card>
    );
}
