import { Card, CardHeader, clasesTile, type Tono } from '@/components/ui/Card';
import LinkButton from '@/components/ui/LinkButton';
import { cn } from '@/lib/utils';
import { ROUTES } from '@/constants/routes';
import type { TipoPregunta } from '../types';

const TIPOS: { clave: TipoPregunta; label: string; tono: Tono }[] = [
    { clave: 'seleccion_multiple', label: 'Selección múltiple', tono: 'blue' },
    { clave: 'verdadero_falso', label: 'Verdadero / Falso', tono: 'indigo' },
    { clave: 'respuesta_abierta', label: 'Respuesta abierta', tono: 'blue' },
    { clave: 'respuesta_numerica', label: 'Respuesta numérica', tono: 'indigo' },
    { clave: 'varios_incisos', label: 'Varios incisos', tono: 'slate' },
];

export default function BancoPreguntasResumen({
    preguntasPorTipo,
}: {
    preguntasPorTipo: Record<TipoPregunta, number>;
}) {
    return (
        <Card className="@container min-w-0 p-4 sm:p-5">
            <CardHeader
                titulo="Banco de preguntas"
                descripcion="Resumen por tipo"
                accion={
                    <LinkButton
                        href={ROUTES.docente.preguntas}
                        className="min-h-10 px-3 text-xs"
                    >
                        Ver banco
                    </LinkButton>
                }
            />

            <div className="mt-4 grid grid-cols-1 gap-3 @min-[340px]:grid-cols-2">
                {/* "Varios incisos" solo aparece si hay preguntas de ese tipo */}
                {TIPOS.filter(
                    (tipo) =>
                        tipo.clave !== 'varios_incisos' ||
                        preguntasPorTipo.varios_incisos > 0,
                ).map((tipo) => (
                    <div
                        key={tipo.clave}
                        className={cn(
                            'flex min-w-0 items-center justify-between gap-2 rounded-lg px-3 py-3',
                            clasesTile(tipo.tono),
                        )}
                    >
                        <span className="min-w-0 break-words text-xs font-medium">{tipo.label}</span>
                        <span className="shrink-0 text-xl font-semibold tabular-nums">
                            {preguntasPorTipo[tipo.clave]}
                        </span>
                    </div>
                ))}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2 border-t border-border pt-4 @min-[280px]:grid-cols-2">
                <LinkButton
                    href={ROUTES.docente.preguntas}
                    className="min-h-11 w-full text-xs"
                >
                    Ver todas
                </LinkButton>
                <LinkButton
                    href={ROUTES.docente.preguntaNueva}
                    variante="primaria"
                    className="min-h-11 w-full text-xs"
                >
                    + Agregar
                </LinkButton>
            </div>
        </Card>
    );
}
