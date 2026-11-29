import { BaseService } from '@/services/api/base.service';

import type {
    DetalleParalelo,
    FilaHistorial,
    ParaleloEstudiante,
} from './types';

/** Llamadas al backend para "Mis paralelos" e "Historial". */
class EstudiantePanelService extends BaseService {
    constructor() {
        // Todas las rutas cuelgan de /estudiante.
        super('/estudiante');
    }

    listarParalelos() {
        return this.get<ParaleloEstudiante[]>('/paralelos');
    }

    detalleParalelo(id: number) {
        return this.get<DetalleParalelo>(`/paralelos/${id}`);
    }

    historial() {
        return this.get<FilaHistorial[]>('/historial');
    }
}

export const estudiantePanelService = new EstudiantePanelService();
