'use client';

import { useRouter } from 'next/navigation';

import PaginaFormulario from '@/components/layout/PaginaFormulario';
import { ROUTES } from '@/constants/routes';
import FormularioEvaluacionGrupal from '@/features/evaluaciones-grupales/components/FormularioEvaluacionGrupal';
import { evaluacionesGrupalesService } from '@/features/evaluaciones-grupales/services/evaluaciones-grupales.service';
import { useAccion } from '@/features/evaluaciones-grupales/useAccion';

export default function NuevaEvaluacionGrupalPage() {
    const router = useRouter();
    const { ocupado, ejecutar } = useAccion();

    return (
        <PaginaFormulario
            titulo="Nueva evaluación grupal"
            descripcion="Paso 1 de 5: datos básicos. Después definirás la actividad, formarás los equipos, configurarás fechas y notas, y publicarás."
            volverHref={ROUTES.docente.evaluacionesGrupales}
            volverTexto="Volver a evaluaciones grupales"
        >
            <FormularioEvaluacionGrupal
                secciones={['informacion']}
                textoBoton="Crear y continuar"
                ocupado={ocupado}
                onGuardar={async (datos, paraleloId) => {
                    if (paraleloId === null) return;
                    const creada = await ejecutar(
                        () => evaluacionesGrupalesService.crear({ ...datos, paralelo_id: paraleloId }),
                        'No se pudo crear la evaluación',
                        'Evaluación creada. Sigue con el paso 2: define la actividad.',
                    );
                    if (creada) router.push(ROUTES.docente.evaluacionGrupalSeccion(creada.evaluacion_grupal_id, 'actividad'));
                }}
            />
        </PaginaFormulario>
    );
}
