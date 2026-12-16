'use client';

import { useRouter } from 'next/navigation';

import PaginaFormulario, { PanelAyuda } from '@/components/layout/PaginaFormulario';
import { useToast } from '@/components/ui/ToastProvider';
import RoleGuard from '@/features/auth/components/RoleGuard';
import { MateriasLoteForm } from '@/features/materias/components/MateriasLoteForm';

export default function NuevaMateriaPage() {
    const router = useRouter();
    const toast = useToast();

    return (
        <RoleGuard rolPermitido="docente">
            <PaginaFormulario
                titulo="Nuevas materias"
                descripcion="Registra una o varias materias en un solo paso."
                volverHref="/docente/materias"
                volverTexto="Volver a materias"
                panelLateral={
                    <PanelAyuda
                        items={[
                            'Usa «Pegar varias a la vez» para traer una lista desde Excel.',
                            'Si dejas el código vacío, se sugiere al salir del nombre.',
                            'Si un código se repite, esa fila se marca en rojo y no se guarda ninguna hasta corregirla.',
                        ]}
                    />
                }
            >
                <MateriasLoteForm
                    onGuardado={(cantidad) => {
                        toast.exito(
                            cantidad === 1
                                ? 'Materia creada'
                                : `${cantidad} materias creadas`,
                            'Ya puedes asociarlas a un periodo.',
                        );
                        router.push('/docente/materias');
                    }}
                    onCancelar={() => router.push('/docente/materias')}
                />
            </PaginaFormulario>
        </RoleGuard>
    );
}
