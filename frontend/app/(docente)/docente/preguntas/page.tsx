'use client';

import { useMemo, useState } from 'react';

import ConfirmDialog from '@/components/ui/ConfirmDialog';

import { useMaterias } from '@/features/materias/hooks/useMaterias';
import { useTemas } from '@/features/temas/hooks/useTemas';

import FiltrosPreguntas from '@/features/preguntas/components/FiltrosPreguntas';
import PreguntaList from '@/features/preguntas/components/PreguntaList';
import { useDebouncedValor } from '@/features/preguntas/hooks/useDebouncedValor';
import { usePreguntas } from '@/features/preguntas/hooks/usePreguntas';
import type {
    FiltrosPreguntas as Filtros,
    TipoFiltroPregunta,
} from '@/features/preguntas/types';

export default function PreguntasPage() {
    const [buscar, setBuscar] = useState('');
    const [materiaId, setMateriaId] = useState('');
    const [temaId, setTemaId] = useState('');
    const [tipo, setTipo] = useState('');
    const [preguntaPendiente, setPreguntaPendiente] = useState<number | null>(null);

    const buscarDiferido = useDebouncedValor(buscar, 350);

    const {
        materias,
        isLoading: cargandoMaterias,
        error: errorMaterias,
    } = useMaterias();
    const {
        temas,
        isLoading: cargandoTemas,
        error: errorTemas,
    } = useTemas();

    const materiasActivas = useMemo(
        () => materias.filter((materia) => materia.activo),
        [materias],
    );

    const filtros = useMemo<Filtros>(
        () => ({
            materia_id: materiaId ? Number(materiaId) : undefined,
            tema_id: temaId ? Number(temaId) : undefined,
            tipo: (tipo as TipoFiltroPregunta) || undefined,
            buscar: buscarDiferido.trim() || undefined,
        }),
        [materiaId, temaId, tipo, buscarDiferido],
    );

    const {
        preguntas,
        isLoading,
        isDeleting,
        error,
        errorEliminacion,
        eliminarPregunta,
        limpiarErrorEliminacion,
    } = usePreguntas(filtros);

    async function confirmarEliminacion() {
        if (preguntaPendiente === null) return;

        await eliminarPregunta(preguntaPendiente);
        setPreguntaPendiente(null);
    }

    const hayFiltros = Boolean(
        materiaId || temaId || tipo || buscar.trim(),
    );

    function cambiarMateria(valor: string) {
        setMateriaId(valor);

        if (!valor) {
            setTemaId('');
            return;
        }

        const temaPertenece = temas.some(
            (tema) =>
                String(tema.tema_id) === temaId &&
                String(tema.materia_id) === valor,
        );

        if (!temaPertenece) setTemaId('');
    }

    function limpiarFiltros() {
        setBuscar('');
        setMateriaId('');
        setTemaId('');
        setTipo('');
    }

    const errorDatos = errorMaterias ?? errorTemas;

    return (
        <main className="mx-auto w-full min-w-0 max-w-7xl space-y-4 p-3 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                    className="text-sm text-muted-foreground"
                    aria-live="polite"
                >
                    <span className="font-semibold text-foreground">
                        {preguntas.length}
                    </span>{' '}
                    {preguntas.length === 1
                        ? 'pregunta encontrada'
                        : 'preguntas encontradas'}
                </p>

                {isLoading && preguntas.length > 0 && (
                    <span className="text-xs text-muted-foreground">
                        Actualizando...
                    </span>
                )}
            </div>

            {errorDatos && (
                <p
                    role="alert"
                    className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-sm text-amber-800 dark:text-amber-100"
                >
                    {errorDatos}
                </p>
            )}
            {errorEliminacion && (
                <div
                    role="alert"
                    className="flex items-start justify-between gap-3 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300"
                >
                    <p>{errorEliminacion}</p>

                    <button
                        type="button"
                        onClick={limpiarErrorEliminacion}
                        className="shrink-0 font-medium underline hover:text-red-900"
                    >
                        Cerrar
                    </button>
                </div>
            )}

            <FiltrosPreguntas
                buscar={buscar}
                onBuscar={setBuscar}
                materiaId={materiaId}
                onMateria={cambiarMateria}
                materias={materiasActivas}
                temaId={temaId}
                onTema={setTemaId}
                temas={temas}
                tipo={tipo}
                onTipo={setTipo}
                hayFiltros={hayFiltros}
                onLimpiar={limpiarFiltros}
                cargandoDatos={cargandoMaterias || cargandoTemas}
            />

            <PreguntaList
                preguntas={preguntas}
                isLoading={isLoading}
                isDeleting={isDeleting}
                error={error}
                hayFiltros={hayFiltros}
                onLimpiarFiltros={limpiarFiltros}
                onEliminar={(id) => setPreguntaPendiente(id)}
            />
            <ConfirmDialog
                abierto={preguntaPendiente !== null}
                titulo="¿Eliminar esta pregunta?"
                textoConfirmar="Eliminar pregunta"
                textoCancelar="Cancelar"
                varianteConfirmar="destructiva"
                procesando={isDeleting}
                onCancelar={() => setPreguntaPendiente(null)}
                onConfirmar={() => void confirmarEliminacion()}
            >
                <p>
                    ¿Estás seguro de que deseas eliminar esta pregunta?
                </p>
                <p>
                    Esta acción no se puede deshacer.
                </p>
            </ConfirmDialog>
        </main>
    );
}


