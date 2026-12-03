'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';

import LinkButton from '@/components/ui/LinkButton';
import { ROUTES } from '@/constants/routes';
import RoleGuard from '@/features/auth/components/RoleGuard';
import FiltrosMateriales from '@/features/materiales/components/FiltrosMateriales';
import MaterialList from '@/features/materiales/components/MaterialList';
import { useMateriales } from '@/features/materiales/hooks/useMateriales';
import { useMaterias } from '@/features/materias/hooks/useMaterias';

export default function MaterialesPage() {
    const [buscar, setBuscar] = useState('');
    const [materiaId, setMateriaId] = useState('');
    const [autorizado, setAutorizado] = useState('');

    const {
        materias,
        isLoading: cargandoMaterias,
        error: errorMaterias,
    } = useMaterias();

    const materiasActivas = useMemo(
        () => materias.filter((materia) => materia.activo),
        [materias],
    );

    const filtros = useMemo(
        () => ({
            materia_id: materiaId ? Number(materiaId) : undefined,
        }),
        [materiaId],
    );

    const { materiales, isLoading, error, cargar } = useMateriales(filtros);

    // Búsqueda y autorización IA se aplican sobre la lista ya cargada.
    const materialesFiltrados = useMemo(() => {
        const texto = buscar.trim().toLowerCase();

        return materiales.filter((material) => {
            if (
                autorizado &&
                String(material.autorizado_ia) !== autorizado
            ) {
                return false;
            }

            if (!texto) return true;

            return [
                material.titulo,
                material.nombre_archivo,
                material.materia ?? '',
                material.tema ?? '',
            ].some((valor) => valor.toLowerCase().includes(texto));
        });
    }, [materiales, buscar, autorizado]);

    const hayFiltros = Boolean(
        buscar.trim() || materiaId || autorizado,
    );

    function limpiarFiltros() {
        setBuscar('');
        setMateriaId('');
        setAutorizado('');
    }

    return (
        <RoleGuard rolPermitido="docente">
            <main className="@container mx-auto w-full min-w-0 max-w-7xl space-y-5 p-3 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-muted-foreground" aria-live="polite">
                        <span className="font-semibold text-foreground">
                            {materialesFiltrados.length}
                        </span>{' '}
                        {materialesFiltrados.length === 1
                            ? 'material encontrado'
                            : 'materiales encontrados'}
                    </p>

                    <div className="flex items-center gap-2">
                        {isLoading && materiales.length > 0 && (
                            <span className="text-xs text-muted-foreground">
                                Actualizando...
                            </span>
                        )}

                        <LinkButton
                            href={ROUTES.docente.materialNuevo}
                            variante="primaria"
                            icono={Plus}
                            className="sm:hidden"
                        >
                            Subir material
                        </LinkButton>
                    </div>
                </div>

                {errorMaterias && (
                    <p
                        role="alert"
                        className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-800 dark:text-amber-100"
                    >
                        {errorMaterias} Los filtros por materia no estarán
                        disponibles.
                    </p>
                )}

                <FiltrosMateriales
                    buscar={buscar}
                    onBuscar={setBuscar}
                    materiaId={materiaId}
                    onMateria={setMateriaId}
                    materias={materiasActivas}
                    autorizado={autorizado}
                    onAutorizado={setAutorizado}
                    hayFiltros={hayFiltros}
                    onLimpiar={limpiarFiltros}
                    cargandoDatos={cargandoMaterias}
                />

                <MaterialList
                    materiales={materialesFiltrados}
                    isLoading={isLoading}
                    error={error}
                    hayFiltros={hayFiltros}
                    onLimpiarFiltros={limpiarFiltros}
                    onReintentar={() => void cargar()}
                />
            </main>
        </RoleGuard>
    );
}


