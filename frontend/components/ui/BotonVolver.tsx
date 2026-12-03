import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

import { BTN_VOLVER } from '@/components/ui/tabla-estilos';
import { cn } from '@/lib/utils';

interface BotonVolverProps {
    href: string;
    children: ReactNode;
    className?: string;
}

/** Botón «← Volver a …» con el mismo aspecto en todo el panel docente. */
export default function BotonVolver({ href, children, className }: BotonVolverProps) {
    return (
        <Link href={href} className={cn(BTN_VOLVER, className)}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            {children}
        </Link>
    );
}
