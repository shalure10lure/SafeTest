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
            descripcion="Primero defines la actividad. Después formarás los equipos y publicarás cuando esté lista."
            volverHref={ROUTES.docente.evaluacionesGrupales}
            volverTexto="Volver a evaluaciones grupales"
        >
            <FormularioEvaluacionGrupal
                textoBoton="Crear y continuar"
                ocupado={ocupado}
                onGuardar={async (datos, paraleloId) => {
                    if (paraleloId === null) return;
                    const creada = await ejecutar(
                        () => evaluacionesGrupalesService.crear({ ...datos, paralelo_id: paraleloId }),
                        'No se pudo crear la evaluación',
                        'Evaluación creada. Ahora forma los equipos.',
                    );
                    if (creada) router.push(`${ROUTES.docente.evaluacionGrupal(creada.evaluacion_grupal_id)}?tab=preparacion`);
                }}
            />
        </PaginaFormulario>
    );
}
