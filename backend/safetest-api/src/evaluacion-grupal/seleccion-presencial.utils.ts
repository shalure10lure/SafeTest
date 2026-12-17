/** Reglas puras del examen grupal presencial: disponibilidad y reparto. */

export type Alcance = 'compartida' | 'individual';

export interface Criterio {
  alcance: Alcance;
  tema_id: number;
  /** null = cualquier dificultad. */
  dificultad: string | null;
  cantidad: number;
  /** null = puntaje propio de la pregunta. */
  puntaje: string | null;
}

export interface Candidata {
  pregunta_id: number;
  tema_id: number;
  dificultad: string | null;
}

export interface Reparto {
  pregunta_id: number;
  /** null = pregunta compartida por el equipo. */
  estudiante_id: number | null;
  criterio: Criterio;
  orden: number;
}

/** Un examen publicado se considera iniciado desde su fecha de inicio. */
export function presencialIniciado(
  e: { estado: string; disponible_desde: Date | null },
  ahora = new Date(),
): boolean {
  return e.estado === 'publicada' && (!e.disponible_desde || e.disponible_desde <= ahora);
}

/**
 * Preguntas distintas que necesita UN equipo frente a las que hay, por tema y
 * dificultad. Basta con revisar el equipo más grande: entre equipos sí se repiten.
 */
export function problemasDeDisponibilidad(
  criterios: readonly Criterio[],
  candidatas: readonly Candidata[],
  integrantes: number,
  nombreTema: (temaId: number) => string = (id) => `#${id}`,
): string[] {
  const problemas: string[] = [];

  for (const temaId of new Set(criterios.map((c) => c.tema_id))) {
    const delTema = criterios.filter((c) => c.tema_id === temaId);
    const disponibles = candidatas.filter((p) => p.tema_id === temaId);
    const demanda = (lista: Criterio[]) =>
      lista.reduce((t, c) => t + c.cantidad * (c.alcance === 'individual' ? integrantes : 1), 0);

    for (const dificultad of new Set(delTema.map((c) => c.dificultad))) {
      if (dificultad === null) continue;
      const pide = demanda(delTema.filter((c) => c.dificultad === dificultad));
      const hay = disponibles.filter((p) => p.dificultad === dificultad).length;
      if (pide > hay) {
        problemas.push(
          `Tema «${nombreTema(temaId)}», dificultad ${dificultad}: se necesitan ${pide} preguntas y hay ${hay}.`,
        );
      }
    }

    const pide = demanda(delTema);
    if (pide > disponibles.length) {
      problemas.push(
        `Tema «${nombreTema(temaId)}»: se necesitan ${pide} preguntas en total y hay ${disponibles.length}.`,
      );
    }
  }

  return problemas;
}

/** Reparte sin repetir ninguna pregunta dentro del equipo. */
export function repartirEquipo(
  criterios: readonly Criterio[],
  candidatas: readonly Candidata[],
  estudiantes: readonly number[],
  barajar: <T>(lista: readonly T[]) => T[],
): Reparto[] {
  const libres = barajar(candidatas);
  const reparto: Reparto[] = [];
  const orden = new Map<number | null, number>();
  // Primero los criterios con dificultad concreta: "cualquiera" toma del resto.
  const ordenados = [...criterios].sort(
    (a, b) => Number(a.dificultad === null) - Number(b.dificultad === null),
  );

  for (const criterio of ordenados) {
    const destinos = criterio.alcance === 'compartida' ? [null] : estudiantes;
    for (const estudiante of destinos) {
      for (let n = 0; n < criterio.cantidad; n += 1) {
        const i = libres.findIndex(
          (p) =>
            p.tema_id === criterio.tema_id &&
            (criterio.dificultad === null || p.dificultad === criterio.dificultad),
        );
        if (i < 0) throw new Error('No hay preguntas suficientes para el reparto');
        const [pregunta] = libres.splice(i, 1);
        orden.set(estudiante, (orden.get(estudiante) ?? 0) + 1);
        reparto.push({
          pregunta_id: pregunta.pregunta_id,
          estudiante_id: estudiante,
          criterio,
          orden: orden.get(estudiante) as number,
        });
      }
    }
  }

  // Cada estudiante numera sus preguntas a continuación de las compartidas.
  const compartidas = orden.get(null) ?? 0;
  return reparto.map((r) =>
    r.estudiante_id === null ? r : { ...r, orden: r.orden + compartidas },
  );
}
