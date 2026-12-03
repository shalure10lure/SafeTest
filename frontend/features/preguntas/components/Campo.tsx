import type { ReactNode } from 'react';

interface CampoProps {
    id: string;
    etiqueta: string;
    opcional?: boolean;
    ayuda?: ReactNode;
    error?: string;
    children: ReactNode;
}

/**
 * Campo de formulario con etiqueta asociada, texto de ayuda y error
 * accesible (`role="alert"`).
 */
export default function Campo({
    id,
    etiqueta,
    opcional,
    ayuda,
    error,
    children,
}: CampoProps) {
    return (
        <div className="min-w-0">
            <label
                htmlFor={id}
                className="mb-1.5 block text-sm font-semibold text-foreground"
            >
                {etiqueta}
                {opcional && (
                    <span className="ml-1 font-normal text-muted-foreground">
                        (opcional)
                    </span>
                )}
            </label>

            {children}

            {error ? (
                <p
                    id={`${id}-descripcion`}
                    role="alert"
                    className="mt-1.5 text-xs text-red-600 dark:text-red-400"
                >
                    {error}
                </p>
            ) : ayuda ? (
                <p
                    id={`${id}-descripcion`}
                    className="mt-1.5 text-xs text-muted-foreground"
                >
                    {ayuda}
                </p>
            ) : null}
        </div>
    );
}


