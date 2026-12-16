import PaginaFormulario, { PanelAyuda } from '@/components/layout/PaginaFormulario';
import ParaleloForm from '@/features/paralelos/components/ParalelosForm';

export default function NuevoParaleloPage() {
  return (
    <PaginaFormulario
      titulo="Crear paralelo"
      descripcion="Completa los datos para registrar un nuevo grupo."
      volverHref="/docente/paralelos"
      volverTexto="Volver a paralelos"
      panelLateral={
        <PanelAyuda
          items={[
            'Un paralelo pertenece a una materia y a un periodo académico.',
            'Si no aparecen opciones, primero registra una materia o un periodo.',
          ]}
        />
      }
    >
      <ParaleloForm />
    </PaginaFormulario>
  );
}
