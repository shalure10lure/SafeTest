/** Autoriza la publicación solo con los servicios necesarios y una bandera explícita. */
export function publicacionCodigoHabilitada(examenId: number, env: Readonly<Record<string, string | undefined>>): boolean {
  if (!Number.isSafeInteger(examenId) || examenId <= 0 ||
      env.PROGRAMACION_PRUEBAS_ESTUDIANTE !== 'true' ||
      env.PROGRAMACION_CORRECCION_AUTOMATICA !== 'true' ||
      !(env.ONLINECOMPILER_API_KEY?.trim() || env.JUDGE0_API_KEY?.trim())) return false;
  // En producción nunca basta con habilitar el piloto ni con una clave válida.
  if (env.NODE_ENV === 'production') {
    return env.PROGRAMACION_PUBLICACION_GENERAL === 'true' && env.PROGRAMACION_PROVEEDOR_AUTORIZADO === 'true';
  }
  if (env.NODE_ENV !== 'development') return false;
  return env.PROGRAMACION_PUBLICACION_GENERAL === 'true' || (
    env.PROGRAMACION_PUBLICACION_LOCAL === 'true' && env.PROGRAMACION_EXAMEN_PILOTO_ID === String(examenId)
  );
}
