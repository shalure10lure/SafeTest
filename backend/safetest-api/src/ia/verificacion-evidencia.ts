// ─────────────────────────────────────────────────────────────────────────────
// Evidencia en el material.
// Las preguntas conceptuales se generan "a partir de los materiales". Para cada
// una el modelo cita el fragmento que respalda la respuesta. Aquí se comprueba
// que esa cita realmente exista en el material: si no existe, la respuesta puede
// ser inventada. Es tolerante con tildes, mayúsculas, saltos de línea y pequeños
// cambios de redacción (extraer texto de un PDF suele alterar espacios).
// ─────────────────────────────────────────────────────────────────────────────

const COBERTURA_MINIMA = 0.8;
const MIN_PALABRAS = 4;

/** Pasa a minúsculas, quita tildes y signos, y separa en palabras. */
export function tokenizar(texto: string): string[] {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ]+/g, ' ')
    .split(' ')
    .filter((palabra) => palabra.length > 0);
}

/** Mayor fracción de palabras de la cita que aparece junta en una ventana del material. */
function mejorCobertura(cita: string[], material: string[]): number {
  const unicas = new Set(cita);
  const ventana = Math.ceil(cita.length * 1.5);

  if (material.length === 0) {
    return 0;
  }

  const conteo = new Map<string, number>();
  let presentes = 0;
  let mejor = 0;

  for (let i = 0; i < material.length; i += 1) {
    const entra = material[i];
    if (unicas.has(entra)) {
      const antes = conteo.get(entra) ?? 0;
      conteo.set(entra, antes + 1);
      if (antes === 0) presentes += 1;
    }

    if (i >= ventana) {
      const sale = material[i - ventana];
      if (unicas.has(sale)) {
        const despues = (conteo.get(sale) ?? 0) - 1;
        conteo.set(sale, despues);
        if (despues === 0) presentes -= 1;
      }
    }

    mejor = Math.max(mejor, presentes / unicas.size);
    if (mejor === 1) break;
  }

  return mejor;
}

/** ¿La cita del modelo aparece (casi literal) en alguno de los materiales? */
export function evidenciaEnMateriales(
  evidencia: string | undefined,
  materiales: readonly { texto: string }[],
): boolean {
  if (!evidencia) {
    return false;
  }

  const cita = tokenizar(evidencia);

  if (cita.length < MIN_PALABRAS) {
    return false;
  }

  return materiales.some(
    (material) => mejorCobertura(cita, tokenizar(material.texto)) >= COBERTURA_MINIMA,
  );
}
