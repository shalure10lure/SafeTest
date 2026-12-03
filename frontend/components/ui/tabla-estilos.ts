// Estilos compartidos de tablas y botones de acción (Materias, Periodos, Paralelos…).
// Sin lógica ni estado: solo clases, para que todas las pantallas se vean igual.

const BTN_BASE =
    'inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50';

/** Editar / Ver detalle: acción principal de la fila. */
export const BTN_EDITAR = `${BTN_BASE} border-primary/30 bg-primary/10 text-primary hover:bg-primary/20`;
/** Activar / Desactivar y acciones neutras. */
export const BTN_NEUTRO = `${BTN_BASE} border-border bg-card text-foreground hover:bg-muted`;
/** Eliminar y acciones que no se pueden deshacer. */
export const BTN_PELIGRO = `${BTN_BASE} border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20`;
/** «← Volver»: botón visible, no un simple enlace de texto. */
export const BTN_VOLVER = `${BTN_BASE} h-10 border-border bg-card px-4 text-foreground shadow-sm hover:bg-muted`;

export const TABLA = 'w-full table-auto text-left text-sm';
export const TABLA_CONTENEDOR = 'hidden overflow-x-auto rounded-xl border border-border bg-card shadow-sm';
export const TABLA_HEAD = 'border-b border-border bg-muted text-xs uppercase tracking-wide text-muted-foreground';
export const TH = 'px-5 py-3.5 font-semibold';
export const TH_ACCIONES = 'px-5 py-3.5 text-right font-semibold';
export const TD = 'px-5 py-4 align-middle';
export const TD_ACCIONES = 'px-5 py-4 align-middle';
export const FILA = 'transition-colors hover:bg-muted/50';
/** Contenedor de botones dentro de la celda de acciones (pegado al borde derecho). */
export const ACCIONES_FILA = 'flex flex-wrap items-center justify-end gap-2';
