import type {
    AnalisisFotoIa,
    CoincidenciaFotoIa,
    ProcedimientoFotoIa,
} from '../analisis-foto.types';

type Tono = 'bien' | 'aviso' | 'mal' | 'neutro';

const TONOS: Record<Tono, string> = {
    bien: 'bg-success-background text-success',
    aviso: 'bg-warning-background text-warning',
    mal: 'bg-destructive/10 text-destructive',
    neutro: 'bg-muted text-muted-foreground',
};

const COINCIDENCIA: Record<CoincidenciaFotoIa, { texto: string; tono: Tono }> = {
    coincide: { texto: 'Coincide con lo escrito', tono: 'bien' },
    parcial: { texto: 'Coincide solo en parte', tono: 'aviso' },
    no_coincide: { texto: 'No coincide con lo escrito', tono: 'mal' },
    solo_foto: { texto: 'No escribió respuesta: se tomó de la foto', tono: 'neutro' },
    ilegible: { texto: 'Foto ilegible: no se pudo verificar', tono: 'aviso' },
};

const PROCEDIMIENTO: Record<ProcedimientoFotoIa, { texto: string; tono: Tono }> = {
    correcto: { texto: 'Procedimiento correcto', tono: 'bien' },
    incompleto: { texto: 'Procedimiento incompleto', tono: 'aviso' },
    incorrecto: { texto: 'Procedimiento incorrecto', tono: 'mal' },
    no_evaluable: { texto: 'No se pudo evaluar', tono: 'neutro' },
};

function Etiqueta({ texto, tono }: { texto: string; tono: Tono }) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONOS[tono]}`}
        >
            {texto}
        </span>
    );
}

/**
 * Qué lee la IA en la foto del procedimiento y cómo se compara con la
 * respuesta escrita. Solo aparece cuando el estudiante adjuntó fotos.
 */
export default function AnalisisFotoCorreccion({ analisis }: { analisis: AnalisisFotoIa }) {
    const coincidencia = COINCIDENCIA[analisis.coincidencia];
    const procedimiento = PROCEDIMIENTO[analisis.procedimiento];

    return (
        <section
            aria-label="Análisis de la foto del procedimiento"
            className="space-y-2 rounded-lg border border-border bg-card/60 p-3 sm:col-span-2"
        >
            <h4 className="text-sm font-semibold">Foto del procedimiento</h4>

            <div>
                <p className="text-xs font-semibold text-muted-foreground">En la foto se lee</p>
                <p className="whitespace-pre-wrap text-sm">{analisis.lectura || '—'}</p>
            </div>

            {typeof analisis.resultado_foto === 'number' && (
                <p className="text-sm">
                    <span className="text-xs font-semibold text-muted-foreground">
                        Resultado final leído en la foto:{' '}
                    </span>
                    <span className="font-semibold">{analisis.resultado_foto}</span>
                </p>
            )}

            <div className="flex flex-wrap gap-2">
                <Etiqueta {...coincidencia} />
                <Etiqueta {...procedimiento} />
            </div>

            {analisis.comentario && (
                <p className="whitespace-pre-wrap text-sm">{analisis.comentario}</p>
            )}
        </section>
    );
}



