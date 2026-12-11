'use client';

import { useParams } from 'next/navigation';

import RetroalimentacionEstudiante from '@/features/retroalimentacion/components/RetroalimentacionEstudiante';

export default function RetroalimentacionResultadoPage() {
    const { id } = useParams<{ id: string }>();
    const examenId = Number(id);

    return <RetroalimentacionEstudiante examenId={examenId} />;
}
