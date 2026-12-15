'use client';

import { useState } from 'react';
import EditorCodigo from '@/features/programacion/components/EditorCodigo';
import type { ConfiguracionCodigo, LenguajeCodigo } from '../types';
import { preguntasService } from '../services/preguntas.service';

/** Usa solo la configuración guardada. No modifica los casos del ejercicio. */
export default function LaboratorioCodigoDocente({ preguntaId, configuracion }: {
    preguntaId: number; configuracion: ConfiguracionCodigo;
}) {
    const [lenguaje, setLenguaje] = useState<LenguajeCodigo>(configuracion.lenguajes_permitidos[0] ?? 'python3');
    const [codigos, setCodigos] = useState(() => ({ ...configuracion.codigo_inicial }));
    return <section className="space-y-3 rounded-xl border border-border bg-muted/50 p-3 sm:p-5">
        <h2 className="text-sm font-semibold">Laboratorio de programación</h2>
        <p className="text-xs text-muted-foreground">Prueba el ejercicio guardado con una entrada propia. No modifica el ejercicio ni guarda notas. Guarda los cambios de configuración antes de probar nuevos lenguajes.</p>
        <EditorCodigo lenguajes={configuracion.lenguajes_permitidos} lenguaje={lenguaje}
            codigo={codigos[lenguaje] ?? ''} onCambiarLenguaje={setLenguaje}
            onCambiarCodigo={codigo => setCodigos(prev => ({ ...prev, [lenguaje]: codigo }))}
            ejecutar={solicitud => preguntasService.ejecutarCodigo(preguntaId, solicitud)} />
    </section>;
}
