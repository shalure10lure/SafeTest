'use client';

import PaginaFormulario, { PanelAyuda } from '@/components/layout/PaginaFormulario';
import { ROUTES } from '@/constants/routes';
import RoleGuard from '@/features/auth/components/RoleGuard';
import MaterialUploadForm from '@/features/materiales/components/MaterialUploadForm';

export default function NuevoMaterialPage() {
    return (
        <RoleGuard rolPermitido="docente">
            <PaginaFormulario
                titulo="Subir material académico"
                descripcion="Carga un documento para que puedas consultarlo y, si lo autorizas, usarlo en la generación de preguntas con IA."
                volverHref={ROUTES.docente.materiales}
                volverTexto="Volver a materiales"
                panelLateral={
                    <PanelAyuda
                        titulo="Sobre el archivo"
                        items={[
                            'Formatos permitidos: PDF, TXT y DOCX, de hasta 10 MB.',
                            'Solo los materiales que autorices se usarán para generar preguntas con IA.',
                        ]}
                    />
                }
            >
                <MaterialUploadForm />
            </PaginaFormulario>
        </RoleGuard>
    );
}
