'use client';

import PaginaFormulario, { PanelAyuda } from '@/components/layout/PaginaFormulario';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FORM_INPUT, FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { temasService } from '@/features/temas/services/temas.service';
import { materiasService } from '@/features/materias/services/materias.service';
import type { Materia } from '@/features/materias/types';

export default function NuevoTemaPage() {
    const router = useRouter();
    const [nombreTema, setNombreTema] = useState('');
    const [materiaId, setMateriaId] = useState('');
    const [materias, setMaterias] = useState<Materia[]>([]);
    const [cargandoMaterias, setCargandoMaterias] = useState(true);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        async function cargarMaterias() {
            try {
                const resultado = await materiasService.getAll();
                const activas = resultado.filter((materia) => materia.activo);
                setMaterias(activas);
            } catch {
                setError('No se pudieron cargar las materias. Comprueba tu sesión.');
            } finally {
                setCargandoMaterias(false);
            }
        }
        void cargarMaterias();
    }, []);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);
        const nombre = nombreTema.trim();
        if (!nombre) {
            setError('Escribe el nombre del tema.');
            return;
        }
        if (!materiaId) {
            setError('Selecciona una materia.');
            return;
        }
        try {
            setGuardando(true);
            await temasService.create({
                nombre_tema: nombre,
                materia_id: Number(materiaId),
            });
            router.push('/docente/temas');
            router.refresh();
        } catch {
            setError('No se pudo crear el tema. Verifica que no exista otro tema con ese nombre en la materia y que la sesión siga activa.');
        } finally {
            setGuardando(false);
        }
    }

    return (
        <PaginaFormulario
            titulo="Crear tema"
            descripcion="Registra un tema y relaciónalo con una de tus materias activas."
            volverHref="/docente/temas"
            volverTexto="Volver a temas"
            panelLateral={
                <PanelAyuda
                    items={[
                        'Un tema agrupa preguntas dentro de una materia.',
                        'El nombre no puede repetirse dentro de la misma materia.',
                        'Luego podrás filtrar el banco de preguntas por tema.',
                    ]}
                />
            }
        >
            <form onSubmit={handleSubmit} className="@container min-w-0 space-y-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6">
                <div>
                    <label htmlFor="nombreTema" className="mb-2 block text-sm font-medium text-foreground">Nombre del tema</label>
                    <input id="nombreTema" type="text" value={nombreTema} onChange={(event) => setNombreTema(event.target.value)} maxLength={150} required placeholder="Ej. Ecuaciones diferenciales" className={FORM_INPUT} />
                </div>
                <div>
                    <label htmlFor="materiaId" className="mb-2 block text-sm font-medium text-foreground">Materia</label>
                    <select id="materiaId" value={materiaId} onChange={(event) => setMateriaId(event.target.value)} required disabled={cargandoMaterias || materias.length === 0} className={`${FORM_INPUT} disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70`}>
                        <option value="">{cargandoMaterias ? 'Cargando materias...' : materias.length === 0 ? 'No hay materias activas' : 'Selecciona una materia'}</option>
                        {materias.map((materia) => (
                            <option key={materia.materia_id} value={materia.materia_id}>{materia.nombre}</option>
                        ))}
                    </select>
                </div>
                {error && <p role="alert" className="break-words rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
                <div className="flex flex-col-reverse gap-3 border-t border-border pt-4 @min-[440px]:flex-row @min-[440px]:justify-end">
                    <Link href="/docente/temas" className={FORM_SECONDARY}>Cancelar</Link>
                    <button type="submit" disabled={guardando || cargandoMaterias || materias.length === 0} className={FORM_PRIMARY}>{guardando ? 'Guardando...' : 'Guardar tema'}</button>
                </div>
            </form>
        </PaginaFormulario>
    );
}





