import type { IncisoCalificacion } from '../calificaciones.types';

const ESTADOS: Record<string, string> = {
  pendiente: 'En cola', procesando: 'Evaluando casos', calificada: 'Evaluada', requiere_revision: 'Requiere revisión',
};
const VEREDICTOS: Record<string, string> = {
  correcto: 'Correcto', incorrecto: 'Incorrecto', sin_respuesta: 'Sin respuesta',
  tiempo_excedido: 'Tiempo excedido', error_ejecucion: 'Error de ejecución o compilación', limite_recursos: 'Límite de recursos',
};
const MOTIVOS: Record<string, string> = {
  configuracion_invalida: 'Configuración inválida', borrador_invalido: 'Borrador inválido',
  lenguaje_no_permitido: 'Lenguaje no permitido', puntaje_invalido: 'Puntaje inválido',
  datos_invalidos: 'Datos de corrección inválidos', motor_no_disponible: 'Motor no disponible',
  revision_manual: 'La respuesta ya fue valorada manualmente', rendicion_no_editable: 'La rendición no admite cambios',
};

/** Vista de solo lectura: no ejecuta ni modifica el código. */
export default function DetalleCodigoDocente({ inciso, numeroPregunta }: { inciso: IncisoCalificacion; numeroPregunta: number }) {
  const entrega = inciso.entrega_codigo;
  const correctos = entrega?.casos.filter((c) => c.estado === 'correcto').length ?? 0;
  const evaluados = entrega?.casos.filter((c) => c.estado !== null).length ?? 0;
  return (
    <article className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold">Pregunta {numeroPregunta} · inciso {inciso.letra} · Programación</h3>
        <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium">{entrega ? ESTADOS[entrega.estado] : 'Sin entrega disponible'}</span>
      </div>
      {entrega ? <>
        <div className="grid gap-2 sm:grid-cols-3 text-sm">
          <div><p className="text-xs text-muted-foreground">Casos correctos</p><strong>{correctos} / {entrega.casos.length || '—'}</strong></div>
          <div><p className="text-xs text-muted-foreground">Resultado del motor</p><strong>{entrega.porcentaje === null ? 'Pendiente' : `${entrega.porcentaje}%`}</strong></div>
          <div><p className="text-xs text-muted-foreground">Puntaje oficial (banco)</p><strong>{inciso.puntaje_obtenido ?? '—'} / {inciso.puntaje_max}</strong></div>
        </div>
        {entrega.motivo && <p className="text-xs text-amber-700 dark:text-amber-300">{MOTIVOS[entrega.motivo] ?? 'Revisar el estado de la entrega.'}</p>}
        {(entrega.estado === 'pendiente' || entrega.estado === 'procesando') && <p className="text-xs text-muted-foreground">La corrección aún no termina ({evaluados} casos evaluados). Actualiza la pantalla antes de asignar una nota manual.</p>}
        <details className="rounded-lg border border-border">
          <summary className="cursor-pointer px-3 py-2 text-sm font-medium">Ver código entregado · {entrega.lenguaje === 'python3' ? 'Python 3' : entrega.lenguaje === 'cpp' ? 'C++' : 'Sin lenguaje'}</summary>
          {entrega.codigo?.trim() ? <pre className="max-h-80 overflow-auto bg-slate-950 p-3 text-xs text-slate-100"><code>{entrega.codigo}</code></pre> : <p className="p-3 text-xs text-muted-foreground">No se entregó código con contenido.</p>}
        </details>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead><tr className="text-muted-foreground"><th className="p-2">Caso</th><th className="p-2">Visibilidad</th><th className="p-2">Peso</th><th className="p-2">Resultado</th></tr></thead>
            <tbody>{entrega.casos.map((caso) => <tr key={caso.orden} className="border-t border-border">
              <td className="p-2">{caso.orden}</td><td className="p-2">{caso.es_publico ? 'Público' : 'Oculto'}</td><td className="p-2">{caso.peso}%</td>
              <td className={`p-2 ${caso.estado === 'correcto' ? 'text-emerald-700 dark:text-emerald-300' : ''}`}>{caso.estado === null ? 'Pendiente' : VEREDICTOS[caso.estado]}</td>
            </tr>)}</tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">El porcentaje del motor no cambia si el docente ajusta la nota oficial. Las entradas y salidas de prueba no se incluyen en esta vista.</p>
      </> : <p className="text-sm text-muted-foreground">No hay una entrega definitiva disponible para consultar.</p>}
    </article>
  );
}
