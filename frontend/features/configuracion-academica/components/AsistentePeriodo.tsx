'use client';

import { FORM_PRIMARY, FORM_SECONDARY } from '@/components/ui/form-styles';
import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';

import Alerta from '@/components/ui/Alerta';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { Card } from '@/components/ui/Card';
import { useToast } from '@/components/ui/ToastProvider';
import { ROUTES } from '@/constants/routes';
import { useMaterias } from '@/features/materias/hooks/useMaterias';
import { usePeriodos } from '@/features/periodos/hooks/usePeriodos';
import type { Periodo } from '@/features/periodos/types';
import { cn } from '@/lib/utils';

import { filaNueva, useAsistentePeriodo } from '../hooks/useAsistentePeriodo';
import type { ErroresFilas } from '../types';
import {
    claveExistente,
    claveNueva,
    filaVacia,
    pluralizar,
    validarMaterias,
    validarPeriodo,
} from '../utils';
import PasoMaterias from './PasoMaterias';
import PasoParalelos, { type MateriaDelAsistente } from './PasoParalelos';
import PasoPeriodo from './PasoPeriodo';
import ResumenAsistente from './ResumenAsistente';

type Paso = 1 | 2 | 3;

const PASOS: { numero: Paso; titulo: string; descripcion: string }[] = [
    { numero: 1, titulo: 'Periodo', descripcion: 'Nombre y fechas' },
    { numero: 2, titulo: 'Materias', descripcion: 'Existentes o nuevas' },
    { numero: 3, titulo: 'Paralelos', descripcion: 'Varios a la vez' },
];

const BOTON_PRIMARIO = FORM_PRIMARY;
const BOTON_SECUNDARIO = FORM_SECONDARY;

/**
 * Asistente de 3 pasos: crea un periodo con sus materias y paralelos
 * sin pasar por tres pantallas distintas. Las pantallas de siempre
 * (Mis materias / Mis periodos / Mis paralelos) siguen funcionando igual.
 */
export default function AsistentePeriodo() {
    const router = useRouter();
    const toast = useToast();

    const asistente = useAsistentePeriodo();
    const { estado } = asistente;

    const materias = useMaterias();
    const periodos = usePeriodos();

    const [paso, setPaso] = useState<Paso>(1);
    const [baseId, setBaseId] = useState<number | null>(null);
    const [confirmando, setConfirmando] = useState(false);
    const [guardarInactivo, setGuardarInactivo] = useState(false);
    const [erroresPeriodo, setErroresPeriodo] = useState<Record<string, string>>({});
    const [erroresLocalesMaterias, setErroresLocalesMaterias] = useState<ErroresFilas>({});
    const [errorGeneralMaterias, setErrorGeneralMaterias] = useState<string | null>(null);

    // Solo se pueden elegir materias activas
    const materiasActivas = useMemo(
        () => materias.materias.filter((m) => m.activo),
        [materias.materias],
    );

    // Periodo más reciente (por fecha de inicio): sirve para "Copiar materias"
    const periodoAnterior = useMemo(() => {
        if (baseId !== null) {
            const elegido = periodos.periodos.find((p) => p.semestre_id === baseId);
            if (elegido) return elegido;
        }
        const ordenados = [...periodos.periodos].sort(
            (a, b) =>
                (b.fecha_inicio ?? '').localeCompare(a.fecha_inicio ?? '') ||
                b.semestre_id - a.semestre_id,
        );
        return ordenados.find((p) => p.materias.length > 0) ?? null;
    }, [periodos.periodos, baseId]);

    // Materias que participan en el periodo (para el paso 3 y el resumen)
    const materiasDelPeriodo: MateriaDelAsistente[] = useMemo(() => {
        const existentes = estado.materiaIds
            .map((id) => materias.materias.find((m) => m.materia_id === id))
            .filter((m): m is NonNullable<typeof m> => !!m)
            .map((m) => ({
                clave: claveExistente(m.materia_id),
                nombre: m.nombre,
                codigo: m.codigo,
                esNueva: false,
            }));

        const nuevas = estado.materiasNuevas
            .filter((fila) => !filaVacia(fila))
            .map((fila) => ({
                clave: claveNueva(fila.clave),
                nombre: fila.nombre.trim() || 'Materia sin nombre',
                codigo: fila.codigo.trim().toUpperCase() || '—',
                esNueva: true,
            }));

        return [...existentes, ...nuevas];
    }, [estado.materiaIds, estado.materiasNuevas, materias.materias]);

    const totalParalelos = materiasDelPeriodo.reduce(
        (suma, materia) => suma + (estado.paralelos[materia.clave]?.length ?? 0),
        0,
    );

    /** Copia fechas, pruebas y materias de un periodo que el docente ya tiene. */
    function elegirBase(periodo: Periodo | null) {
        setBaseId(periodo?.semestre_id ?? null);
        if (!periodo) return;

        asistente.cambiarPeriodo({
            nroPruebas: String(periodo.nro_pruebas),
            fechaInicio: periodo.fecha_inicio ?? '',
            fechaFin: periodo.fecha_fin ?? '',
            tipo: 'personalizado',
        });
        asistente.cambiarMateriaIds(
            periodo.materias.filter((m) => m.activo).map((m) => m.materia_id),
        );
        setErroresPeriodo({});
    }

    /** Valida el paso actual y, si todo está bien, avanza. */
    function continuar() {
        if (paso === 1) {
            const errores = validarPeriodo(estado.periodo);
            setErroresPeriodo(errores);
            if (Object.keys(errores).length > 0) return;
            setPaso(2);
            return;
        }

        if (paso === 2) {
            const { general, filas } = validarMaterias(
                estado.materiaIds,
                estado.materiasNuevas,
                materias.materias.map((m) => m.codigo),
            );
            setErroresLocalesMaterias(filas);
            setErrorGeneralMaterias(general);
            if (general) return;
            setPaso(3);
        }
    }

    /** Mueve a un paso y limpia el aviso de error del envío anterior. */
    function irAPaso(destino: Paso) {
        asistente.limpiarErrorEnvio();
        setPaso(destino);
    }

    async function crear() {
        const resultado = await asistente.enviar({ activo: !guardarInactivo });
        setConfirmando(false);

        if (!resultado) return; // el error se muestra arriba; el hook ya sabe a qué paso volver

        const partes = [
            pluralizar(resultado.paralelos_creados, 'paralelo', 'paralelos'),
            resultado.materias_creadas > 0
                ? pluralizar(resultado.materias_creadas, 'materia nueva', 'materias nuevas')
                : null,
        ].filter(Boolean);

        toast.exito(
            `Periodo ${resultado.periodo.gestion} ${guardarInactivo ? 'guardado como inactivo' : 'creado'}`,
            `Se crearon ${partes.join(' y ')}. ${
                guardarInactivo
                    ? 'Puedes activarlo cuando quieras desde «Mis periodos».'
                    : 'Ya puedes invitar estudiantes y crear evaluaciones.'
            }`,
        );
        router.push(ROUTES.docente.resumen);
    }

    // Si el servidor rechazó algo, volvemos al paso donde se corrige
    const errorEnvio = asistente.errorEnvio;
    const pasoAMostrar: Paso = paso;

    return (
        <div className="@container mx-auto w-full min-w-0 max-w-[1400px] space-y-5">
            {/* ---------- Indicador de pasos (en línea, como en «Crear evaluación») ---------- */}
            <nav
                aria-label="Pasos del asistente"
                className="rounded-xl border border-border bg-card p-4 shadow-sm sm:p-5"
            >
                <ol className="flex min-w-0 items-start">
                    {PASOS.map((item, indice) => {
                        const completado = item.numero < paso;
                        const actual = item.numero === paso;
                        const esUltimo = indice === PASOS.length - 1;

                        return (
                            <li
                                key={item.numero}
                                aria-current={actual ? 'step' : undefined}
                                className={cn('flex min-w-0 items-start', !esUltimo && 'flex-1')}
                            >
                                <div className="flex min-w-0 flex-col items-center gap-1.5 text-center">
                                    <span
                                        className={cn(
                                            'flex size-9 shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
                                            completado && 'border-primary bg-primary text-primary-foreground',
                                            actual && 'border-primary bg-card text-primary ring-4 ring-primary/15',
                                            !completado && !actual && 'border-input bg-card text-muted-foreground',
                                        )}
                                    >
                                        {completado ? <Check className="size-4" aria-hidden="true" /> : item.numero}
                                    </span>
                                    <span className="min-w-0">
                                        <span
                                            className={cn(
                                                'block text-sm font-medium',
                                                actual || completado ? 'text-foreground' : 'text-muted-foreground',
                                            )}
                                        >
                                            {item.titulo}
                                        </span>
                                        <span className="hidden text-xs text-muted-foreground @min-[560px]:block">
                                            {item.descripcion}
                                        </span>
                                    </span>
                                </div>

                                {!esUltimo && (
                                    <span
                                        aria-hidden="true"
                                        className={cn(
                                            'mx-2 mt-[18px] h-0.5 flex-1 rounded-full sm:mx-4',
                                            completado ? 'bg-primary' : 'bg-border',
                                        )}
                                    />
                                )}
                            </li>
                        );
                    })}
                </ol>
            </nav>

            <div className="min-w-0 space-y-5">
            {/* ---------- Error del envío (qué pasó + qué hacer) ---------- */}
            {errorEnvio && (
                <Alerta
                    tono="error"
                    titulo={errorEnvio.titulo}
                    onCerrar={asistente.limpiarErrorEnvio}
                    accion={
                        errorEnvio.pasoDelError !== paso ? (
                            <button
                                type="button"
                                onClick={() => irAPaso(errorEnvio.pasoDelError)}
                                className="rounded-lg border border-red-200 dark:border-red-800 bg-card px-3 py-1.5 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-50"
                            >
                                Ir al paso {errorEnvio.pasoDelError} para corregir
                            </button>
                        ) : undefined
                    }
                >
                    {errorEnvio.detalle}
                </Alerta>
            )}

            {/* ---------- Contenido del paso ---------- */}
            <Card className="@container min-w-0 p-5 sm:p-7">
                {pasoAMostrar === 1 && (
                    <PasoPeriodo
                        datos={estado.periodo}
                        errores={erroresPeriodo}
                        onCambiar={asistente.cambiarPeriodo}
                        periodosExistentes={periodos.periodos}
                        baseId={baseId}
                        onElegirBase={elegirBase}
                    />
                )}

                {pasoAMostrar === 2 && (
                    <PasoMaterias
                        materiasExistentes={materiasActivas}
                        cargando={materias.isLoading}
                        errorCarga={materias.error}
                        materiasPeriodoAnterior={periodoAnterior?.materias ?? []}
                        nombrePeriodoAnterior={periodoAnterior?.gestion ?? null}
                        materiaIds={estado.materiaIds}
                        onCambiarIds={asistente.cambiarMateriaIds}
                        nuevas={estado.materiasNuevas}
                        onCambiarNuevas={(filas) => {
                            asistente.cambiarMateriasNuevas(filas);
                            setErroresLocalesMaterias({});
                            setErrorGeneralMaterias(null);
                        }}
                        errores={{ ...erroresLocalesMaterias, ...asistente.erroresServidor }}
                        errorGeneral={errorGeneralMaterias}
                    />
                )}

                {pasoAMostrar === 3 && (
                    <div className="space-y-5">
                        <PasoParalelos
                            materias={materiasDelPeriodo}
                            paralelos={estado.paralelos}
                            onCambiar={asistente.cambiarParalelos}
                        />
                    </div>
                )}
            </Card>

            {/* ---------- Botones de navegación ---------- */}
            <div className="flex flex-col-reverse gap-2 @min-[480px]:flex-row @min-[480px]:justify-between">
                <div className="flex flex-col-reverse gap-2 @min-[480px]:flex-row">
                    <button
                        type="button"
                        onClick={() => router.push(ROUTES.docente.resumen)}
                        disabled={asistente.enviando}
                        className={BOTON_SECUNDARIO}
                    >
                        Cancelar
                    </button>
                    {paso > 1 && (
                        <button
                            type="button"
                            onClick={() => irAPaso((paso - 1) as Paso)}
                            disabled={asistente.enviando}
                            className={BOTON_SECUNDARIO}
                        >
                            ← Atrás
                        </button>
                    )}
                </div>

                {paso < 3 ? (
                    <button type="button" onClick={continuar} className={BOTON_PRIMARIO}>
                        Continuar →
                    </button>
                ) : (
                    <button
                        type="button"
                        onClick={() => setConfirmando(true)}
                        disabled={asistente.enviando}
                        className={BOTON_PRIMARIO}
                    >
                        {asistente.enviando ? 'Creando…' : 'Crear periodo'}
                    </button>
                )}
            </div>

            <ConfirmDialog
                abierto={confirmando}
                titulo="¿Crear este periodo?"
                textoConfirmar={guardarInactivo ? 'Guardar como inactivo' : 'Sí, crear periodo'}
                textoCancelar="Cancelar"
                procesando={asistente.enviando}
                onCancelar={() => setConfirmando(false)}
                onConfirmar={() => void crear()}
            >
                <ResumenAsistente
                    gestion={estado.periodo.gestion}
                    totalMaterias={materiasDelPeriodo.length}
                    materiasNuevas={materiasDelPeriodo.filter((m) => m.esNueva).length}
                    totalParalelos={totalParalelos}
                />
                <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border bg-muted/40 p-3 text-foreground">
                    <input
                        type="checkbox"
                        checked={guardarInactivo}
                        onChange={(e) => setGuardarInactivo(e.target.checked)}
                        className="mt-0.5 size-4 accent-[var(--primary)]"
                    />
                    <span className="text-sm">
                        <span className="font-medium">Guardar como inactivo (borrador)</span>
                        <span className="block text-xs text-muted-foreground">
                            No aparecerá al crear evaluaciones hasta que lo actives en «Mis periodos».
                        </span>
                    </span>
                </label>
            </ConfirmDialog>

            {/* Atajo: agregar una fila vacía al entrar al paso 2 sin materias nuevas */}
            {paso === 2 && estado.materiasNuevas.length === 0 && materiasActivas.length === 0 && !materias.isLoading && (
                <button
                    type="button"
                    onClick={() => asistente.cambiarMateriasNuevas([filaNueva()])}
                    className="text-sm font-medium text-primary hover:underline"
                >
                    Empezar agregando mi primera materia
                </button>
            )}
            </div>
        </div>
    );
}


