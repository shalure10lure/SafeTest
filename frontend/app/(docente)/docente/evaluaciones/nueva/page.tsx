import EvaluacionInfoForm from '@/features/evaluaciones/components/EvaluacionInfoForm';
import PasosEvaluacion from '@/features/evaluaciones/components/PasosEvaluacion';

export default function CrearEvaluacionPage() {
    return (
        <main className="@container mx-auto w-full min-w-0 max-w-[1400px] space-y-6 p-3 sm:p-6">
            <PasosEvaluacion pasoActual={1} />

            <section>
                <h2 className="text-base font-semibold text-foreground">
                    Información general
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                    Define los datos básicos de la evaluación. Solo se muestran tus
                    materias y paralelos.
                </p>

                <div className="mt-5">
                    <EvaluacionInfoForm />
                </div>
            </section>
        </main>
    );
}

