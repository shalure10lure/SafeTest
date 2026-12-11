"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Copy } from "lucide-react";

import LinkButton from "@/components/ui/LinkButton";
import { ROUTES } from "@/constants/routes";
import { cn } from "@/lib/utils";
import type { DificultadPregunta } from "@/features/preguntas/types";

import {
  formatearPuntos,
  parsearPuntaje,
  puntajesIguales,
  repartirIgual,
  repartirProporcional,
  sumarPuntos,
} from "../formato";
import { useBancoPreguntas } from "../hooks/useBancoPreguntas";
import { useEvaluacion } from "../hooks/useEvaluacion";
import { mensajeDeError } from "../mensaje-error";
import { evaluacionesService } from "../services/evaluaciones.service";
import type {
  EvaluacionDetalle,
  GuardarSeleccionDto,
  ModoSeleccion,
  PuntajePreguntaSeleccion,
} from "../types";

import CriteriosAleatorios, {
  type DisponiblesPorDificultad,
  type FilaCriterio,
} from "./CriteriosAleatorios";
import PanelSeleccionadas from "./PanelSeleccionadas";
import PreguntaBancoItem from "./PreguntaBancoItem";
import SelectorModo from "./SelectorModo";

/** Quita tildes y mayúsculas para que "limite" encuentre "Límites". */
function normalizar(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function FormularioSeleccion({
  evaluacion,
}: {
  evaluacion: EvaluacionDetalle;
}) {
  const router = useRouter();

  const materiaEvaluacionId = evaluacion.materia?.materia_id ?? null;

  const [modo, setModo] = useState<ModoSeleccion>(evaluacion.modo_seleccion);

  // Modo manual
  const [seleccionIds, setSeleccionIds] = useState<number[]>(
    evaluacion.pregunta_ids,
  );
  /**
   * Ediciones del puntaje por pregunta. Si una pregunta no tiene entrada, se
   * muestra su puntaje guardado o, al agregarla, el del banco.
   */
  const [puntajes, setPuntajes] = useState<Record<number, string>>({});
  /**
   * Ediciones del puntaje por inciso. Solo se usan para preguntas con más de
   * un inciso; si falta una letra se muestra el peso guardado o el del banco.
   */
  const [incisos, setIncisos] = useState<
    Record<number, Record<string, string>>
  >({});
  const [temaId, setTemaId] = useState<number | null>(null);
  const [busqueda, setBusqueda] = useState("");

  // Modo aleatorio
  const [filas, setFilas] = useState<FilaCriterio[]>(() =>
    evaluacion.criterios.length > 0
      ? evaluacion.criterios.map((criterio, indice) => ({
          clave: indice + 1,
          tema_id: criterio.tema_id,
          dificultad: criterio.dificultad ?? null,
          cantidad: criterio.cantidad,
        }))
      : [{ clave: 1, tema_id: null, dificultad: null, cantidad: 2 }],
  );
  const siguienteClave = useRef(filas.length + 1);

  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState("");

  const { banco, conocidas, cargando, error } = useBancoPreguntas(
    evaluacion.examen_id,
    materiaEvaluacionId,
    // La selección guardada se muestra aunque la pregunta ya no esté en el banco.
    evaluacion.preguntas,
  );

  const bancoActualizado =
    materiaEvaluacionId === null || banco?.materia_id === materiaEvaluacionId;

  const visibles = useMemo(() => {
    const preguntas = banco?.preguntas ?? [];
    const texto = normalizar(busqueda.trim());

    return preguntas.filter(
      (pregunta) =>
        (temaId === null || pregunta.tema.tema_id === temaId) &&
        (!texto ||
          normalizar(
            `${pregunta.enunciado} ${pregunta.tema.nombre_tema}`,
          ).includes(texto)),
    );
  }, [banco, busqueda, temaId]);

  const disponiblesPorDificultad = useMemo<DisponiblesPorDificultad>(() => {
    const conteos: DisponiblesPorDificultad = {};

    for (const pregunta of banco?.preguntas ?? []) {
      if (!pregunta.dificultad) continue;

      const temaId = pregunta.tema.tema_id;
      const porNivel = conteos[temaId] ?? {};
      porNivel[pregunta.dificultad] =
        (porNivel[pregunta.dificultad] ?? 0) + 1;
      conteos[temaId] = porNivel;
    }

    return conteos;
  }, [banco]);

  function disponiblesDe(
    temaId: number | null,
    dificultad: DificultadPregunta | null,
  ): number {
    if (temaId === null || dificultad === null) return 0;

    return disponiblesPorDificultad[temaId]?.[dificultad] ?? 0;
  }

  function textoPuntaje(id: number): string {
    const editado = puntajes[id];

    if (editado !== undefined) return editado;

    const pregunta = conocidas[id];

    if (!pregunta) return "";

    // Puntaje guardado en esta evaluación o, al agregarla, un reparto
    // equitativo del total configurado. El banco ya no define puntajes.
    if (pregunta.puntaje !== null && pregunta.puntaje !== undefined) {
      return String(pregunta.puntaje);
    }

    if (evaluacion.puntaje_total !== null && seleccionIds.length > 0) {
      return formatearPuntos(
        evaluacion.puntaje_total / seleccionIds.length,
      );
    }

    return "1";
  }

  const items = seleccionIds.map((id) => {
    const lista = incisosDe(id);

    return {
      id,
      pregunta: conocidas[id],
      puntaje: textoPuntaje(id),
      incisos:
        lista.length > 1
          ? lista.map((inciso) => ({
              letra: inciso.letra,
              puntaje: textoInciso(id, inciso.letra),
            }))
          : undefined,
    };
  });

  function incisosDe(id: number) {
    return conocidas[id]?.incisos ?? [];
  }

  function textoInciso(id: number, letra: string): string {
    const editado = incisos[id]?.[letra];

    if (editado !== undefined) return editado;

    const lista = incisosDe(id);
    const indice = lista.findIndex((item) => item.letra === letra);

    if (indice < 0) return "";

    const inciso = lista[indice];
    const totalPregunta = parsearPuntaje(textoPuntaje(id));
    const sumaActual = sumarPuntos(lista.map((item) => item.puntaje));

    // Si los pesos guardados ya suman el puntaje de la pregunta, se usan tal
    // cual. Si no (pregunta nueva o total redistribuido), se escalan desde el
    // banco para que el desglose siempre cierre.
    if (
      totalPregunta === null ||
      puntajesIguales(sumaActual, totalPregunta)
    ) {
      return formatearPuntos(inciso.puntaje);
    }

    const reparto = repartirProporcional(
      totalPregunta,
      lista.map((item) => item.puntaje),
    );

    return formatearPuntos(reparto[indice] ?? 0);
  }

  /** Pesos actuales de los incisos, incluidas las ediciones válidas. */
  function pesosIncisosActuales(id: number): number[] | null {
    const lista = incisosDe(id);

    if (lista.length === 0) return null;

    const editados = incisos[id];

    if (editados) {
      const valores = lista.map((inciso) =>
        parsearPuntaje(
          editados[inciso.letra] ?? textoInciso(id, inciso.letra),
        ),
      );

      if (valores.every((valor): valor is number => valor !== null)) {
        return valores;
      }
    }

    return lista.map((inciso) => inciso.puntaje);
  }

  /** Aplica nuevos totales por pregunta y reparte cada desglose interno. */
  function aplicarPuntajes(nuevos: Record<number, number>) {
    setPuntajes((actual) => {
      const siguientes = { ...actual };

      for (const [clave, total] of Object.entries(nuevos)) {
        siguientes[Number(clave)] = formatearPuntos(total);
      }

      return siguientes;
    });

    setIncisos((actual) => {
      const siguientes = { ...actual };

      for (const [clave, total] of Object.entries(nuevos)) {
        const id = Number(clave);
        const actuales = pesosIncisosActuales(id);

        if (!actuales || actuales.length <= 1) continue;

        const reparto = repartirProporcional(total, actuales);

        siguientes[id] = Object.fromEntries(
          incisosDe(id).map((inciso, indice) => [
            inciso.letra,
            formatearPuntos(reparto[indice] ?? 0),
          ]),
        );
      }

      return siguientes;
    });
  }

  function sumaPuntajesActuales(): number | null {
    const valores = seleccionIds.map((id) => parsearPuntaje(textoPuntaje(id)));

    if (valores.some((valor) => valor === null)) return null;

    return sumarPuntos(valores.filter((valor): valor is number => valor !== null));
  }

  function repartirIgualPreguntas() {
    if (seleccionIds.length === 0) return;

    const total = evaluacion.puntaje_total ?? sumaPuntajesActuales();

    if (total === null || total <= 0) return;

    const reparto = repartirIgual(total, seleccionIds.length);

    aplicarPuntajes(
      Object.fromEntries(
        seleccionIds.map((id, indice) => [id, reparto[indice] ?? 0]),
      ),
    );
  }

  function repartirProporcionalPreguntas(total: number) {
    if (seleccionIds.length === 0 || total <= 0) return;

    const partes = seleccionIds.map(
      (id) => parsearPuntaje(textoPuntaje(id)) ?? 0,
    );
    const reparto = repartirProporcional(total, partes);

    aplicarPuntajes(
      Object.fromEntries(
        seleccionIds.map((id, indice) => [id, reparto[indice] ?? 0]),
      ),
    );
  }

  function alternar(id: number) {
    const quitar = seleccionIds.includes(id);

    setSeleccionIds((actual) =>
      quitar ? actual.filter((existente) => existente !== id) : [...actual, id],
    );

    if (quitar) {
      // Al volver a agregarla, el puntaje inicial vuelve a ser el del banco.
      setPuntajes((actual) => {
        const siguientes = { ...actual };
        delete siguientes[id];
        return siguientes;
      });
      setIncisos((actual) => {
        const siguientes = { ...actual };
        delete siguientes[id];
        return siguientes;
      });
    }
  }

  function cambiarPuntaje(id: number, valor: string) {
    setPuntajes((actual) => ({ ...actual, [id]: valor }));

    const nuevo = parsearPuntaje(valor);
    const actuales = pesosIncisosActuales(id);

    // Al cambiar el total de la pregunta, el desglose interno se reescala
    // proporcionalmente para que siga sumando el nuevo puntaje.
    if (nuevo !== null && actuales && actuales.length > 1) {
      const reparto = repartirProporcional(nuevo, actuales);

      setIncisos((actual) => ({
        ...actual,
        [id]: Object.fromEntries(
          incisosDe(id).map((inciso, indice) => [
            inciso.letra,
            formatearPuntos(reparto[indice] ?? 0),
          ]),
        ),
      }));
    }
  }

  function cambiarInciso(id: number, letra: string, valor: string) {
    setIncisos((actual) => ({
      ...actual,
      [id]: {
        ...(actual[id] ?? {}),
        [letra]: valor,
      },
    }));
  }

  function cambiarTema(clave: number, temaId: number | null) {
    setFilas((actual) =>
      actual.map((fila) => {
        if (fila.clave !== clave) return fila;

        if (temaId === null) {
          return { ...fila, tema_id: null, dificultad: null };
        }

        // La dificultad disponible cambia con el tema: se conserva solo si
        // todavía tiene preguntas y, en ese caso, se ajusta la cantidad.
        const dificultad =
          fila.dificultad && disponiblesDe(temaId, fila.dificultad) > 0
            ? fila.dificultad
            : null;
        const maximo = disponiblesDe(temaId, dificultad);
        const cantidad =
          maximo > 0
            ? Math.min(Math.max(fila.cantidad, 1), maximo)
            : fila.cantidad;

        return { ...fila, tema_id: temaId, dificultad, cantidad };
      }),
    );
  }

  function cambiarDificultad(
    clave: number,
    dificultad: DificultadPregunta | null,
  ) {
    setFilas((actual) =>
      actual.map((fila) => {
        if (fila.clave !== clave) return fila;

        if (dificultad === null) {
          return { ...fila, dificultad: null };
        }

        const maximo = disponiblesDe(fila.tema_id, dificultad);
        const cantidad = Math.min(
          Math.max(fila.cantidad, 1),
          Math.max(maximo, 1),
        );

        return { ...fila, dificultad, cantidad };
      }),
    );
  }

  function cambiarCantidad(clave: number, cantidad: number) {
    setFilas((actual) =>
      actual.map((fila) => {
        if (fila.clave !== clave) return fila;

        const maximo = disponiblesDe(fila.tema_id, fila.dificultad);
        const limite = Math.max(maximo, 1);

        return { ...fila, cantidad: Math.max(1, Math.min(cantidad, limite)) };
      }),
    );
  }

  function agregarFila() {
    const clave = siguienteClave.current++;

    setFilas((actual) => [
      ...actual,
      { clave, tema_id: null, dificultad: null, cantidad: 2 },
    ]);
  }

  function quitarFila(clave: number) {
    setFilas((actual) =>
      actual.length === 1
        ? actual
        : actual.filter((fila) => fila.clave !== clave),
    );
  }

  async function guardar() {
    setErrorGuardar("");

    let datos: GuardarSeleccionDto;

    if (modo === "manual") {
      if (seleccionIds.length === 0) {
        setErrorGuardar("Selecciona al menos una pregunta.");
        return;
      }

      const puntajesSeleccionados: PuntajePreguntaSeleccion[] = [];

      for (const id of seleccionIds) {
        const puntaje = parsearPuntaje(textoPuntaje(id));

        if (puntaje === null) {
          setErrorGuardar(
            "Cada pregunta debe tener un puntaje mayor que cero con un máximo de 2 decimales.",
          );
          return;
        }

        const item: PuntajePreguntaSeleccion = { pregunta_id: id, puntaje };
        const listaIncisos = incisosDe(id);

        // El desglose solo se envía para preguntas con varios incisos.
        if (listaIncisos.length > 1) {
          const valores = listaIncisos.map((inciso) =>
            parsearPuntaje(textoInciso(id, inciso.letra)),
          );

          if (valores.some((valor) => valor === null)) {
            setErrorGuardar(
              "Cada inciso debe tener un puntaje mayor que cero con un máximo de 2 decimales.",
            );
            return;
          }

          const numeros = valores.filter(
            (valor): valor is number => valor !== null,
          );
          const sumaIncisos = sumarPuntos(numeros);

          if (!puntajesIguales(sumaIncisos, puntaje)) {
            setErrorGuardar(
              `La suma de los incisos de la pregunta #${id} (${formatearPuntos(sumaIncisos)} pts) debe coincidir con su puntaje (${formatearPuntos(puntaje)} pts).`,
            );
            return;
          }

          item.incisos = listaIncisos.map((inciso, indice) => ({
            letra: inciso.letra,
            puntaje: numeros[indice],
          }));
        }

        puntajesSeleccionados.push(item);
      }

      const suma = sumarPuntos(
        puntajesSeleccionados.map((puntaje) => puntaje.puntaje),
      );
      const totalConfigurado = evaluacion.puntaje_total ?? null;

      if (totalConfigurado !== null && suma > totalConfigurado) {
        setErrorGuardar(
          `La suma de los puntajes (${formatearPuntos(suma)} pts) no puede superar el puntaje total configurado (${formatearPuntos(totalConfigurado)} pts).`,
        );
        return;
      }

      datos = {
        modo_seleccion: "manual",
        pregunta_ids: seleccionIds,
        puntajes: puntajesSeleccionados,
      };
    } else {
      const criterios = filas.flatMap((fila) =>
        fila.tema_id === null || fila.dificultad === null
          ? []
          : [
              {
                tema_id: fila.tema_id,
                dificultad: fila.dificultad,
                cantidad: fila.cantidad,
              },
            ],
      );

      if (criterios.length !== filas.length) {
        setErrorGuardar(
          "Selecciona un tema y una dificultad en cada criterio, o quita las filas que no uses.",
        );
        return;
      }

      datos = { modo_seleccion: "aleatorio", criterios };
    }

    setGuardando(true);

    try {
      await evaluacionesService.guardarSeleccion(evaluacion.examen_id, datos);

      router.push(ROUTES.docente.evaluacionConfiguracion(evaluacion.examen_id));
    } catch (e) {
      setErrorGuardar(
        mensajeDeError(
          e,
          "No se pudo guardar la selección. Inténtalo de nuevo.",
        ),
      );
      setGuardando(false);
    }
  }

  return (
    <div
      className={cn(
        "grid min-w-0 gap-5",
        modo === "manual" && "@min-[820px]:grid-cols-[minmax(0,1fr)_17.5rem]",
      )}
    >
      <div className="min-w-0 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Seleccionar preguntas
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Elige cómo se conformará la evaluación a partir de tu banco.
          </p>
        </div>

        <SelectorModo modo={modo} onCambiar={setModo} aleatorioDisponible />

        {modo === "manual" ? (
          <>
            <div className="flex gap-2.5 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 p-3 text-xs text-blue-800 dark:text-blue-100">
              <Copy className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <p>
                <strong>Reutilización:</strong> las preguntas se agregan como
                referencia. Seguirán disponibles en el banco y podrás usarlas en
                otras evaluaciones. Cada pregunta inicia con el puntaje del
                banco y puedes ajustarlo en el panel.
              </p>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar en el banco..."
                aria-label="Buscar en el banco"
                className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600"
              />

              <select
                value={temaId ?? ""}
                onChange={(e) => setTemaId(Number(e.target.value) || null)}
                aria-label="Filtrar por tema"
                className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 bg-card px-3 text-sm text-slate-900 dark:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-600 sm:w-48"
              >
                <option value="">Todos los temas</option>
                {banco?.temas.map((tema) => (
                  <option key={tema.tema_id} value={tema.tema_id}>
                    {tema.nombre_tema}
                  </option>
                ))}
              </select>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
              {visibles.length} de {banco?.preguntas.length ?? 0} preguntas en
              tu banco
            </p>

            {cargando ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">Cargando preguntas...</p>
            ) : error ? (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            ) : visibles.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-800 bg-card p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                {banco && banco.preguntas.length === 0
                  ? "No tienes preguntas en esta materia todavía."
                  : "Ninguna pregunta coincide con la búsqueda."}
              </p>
            ) : (
              <ul className="space-y-3">
                {visibles.map((pregunta) => (
                  <li key={pregunta.pregunta_id}>
                    <PreguntaBancoItem
                      pregunta={pregunta}
                      seleccionada={seleccionIds.includes(pregunta.pregunta_id)}
                      onAlternar={() => alternar(pregunta.pregunta_id)}
                    />
                  </li>
                ))}
              </ul>
            )}
          </>
        ) : (
          <CriteriosAleatorios
            filas={filas}
            temas={banco?.temas ?? []}
            disponiblesPorDificultad={disponiblesPorDificultad}
            materiaNombre={evaluacion.materia?.nombre ?? "la materia"}
            totalMateria={banco?.preguntas.length ?? 0}
            cargando={cargando || !bancoActualizado}
            error={error}
            onCambiarTema={cambiarTema}
            onCambiarDificultad={cambiarDificultad}
            onCambiarCantidad={cambiarCantidad}
            onAgregar={agregarFila}
            onQuitar={quitarFila}
          />
        )}

        {errorGuardar && (
          <p className="text-sm text-red-600 dark:text-red-400" role="alert">
            {errorGuardar}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <LinkButton
            href={ROUTES.docente.evaluacionEditar(evaluacion.examen_id)}
          >
            ← Anterior
          </LinkButton>

          <button
            type="button"
            onClick={guardar}
            disabled={guardando}
            className="inline-flex h-9 items-center justify-center rounded-lg bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {guardando
              ? "Guardando..."
              : modo === "manual" && seleccionIds.length > 0
                ? `Siguiente (${seleccionIds.length}) →`
                : "Siguiente →"}
          </button>
        </div>
      </div>

      {modo === "manual" && (
        <PanelSeleccionadas
          items={items}
          onQuitar={alternar}
          onCambiarPuntaje={cambiarPuntaje}
          onCambiarInciso={cambiarInciso}
          onRepartirIgual={repartirIgualPreguntas}
          onRepartirProporcional={repartirProporcionalPreguntas}
          puntajeTotal={evaluacion.puntaje_total}
        />
      )}
    </div>
  );
}

export default function SeleccionPreguntas({ examenId }: { examenId: number }) {
  const { evaluacion, cargando, error } = useEvaluacion(examenId);

  if (cargando) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
        Cargando evaluación...
      </p>
    );
  }

  if (error || !evaluacion) {
    return (
      <p className="text-sm text-red-600 dark:text-red-400" role="alert">
        {error || "No se pudo cargar la evaluación."}
      </p>
    );
  }

  if (evaluacion.estado !== "borrador") {
    return (
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Solo puedes cambiar las preguntas de una evaluación en borrador.{" "}
        <Link
          href={ROUTES.docente.evaluaciones}
          className="font-medium text-blue-700 dark:text-blue-300 underline"
        >
          Volver a Mis evaluaciones
        </Link>
      </p>
    );
  }

  return <FormularioSeleccion evaluacion={evaluacion} />;
}


