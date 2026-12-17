import { citaSoloNombres, leerCriterio, refinarPropuesta, resumirColaboracion } from './ia-evidencias';

const DOCUMENTO = [
  'UNIVERSIDAD X. Proyecto grupal. Integrantes: Ana Pérez Rojas, Luis Gómez Soliz.',
  'Análisis de requisitos: se identificaron los actores del sistema y los casos de uso principales para la gestión de pedidos.',
  'Conclusiones: el sistema propuesto reduce el tiempo de atención y facilita el control del inventario en la tienda.',
].join('\n');

const base = { valoracion: 'Buen trabajo', explicacion: 'Cumple casi todo.', confianza: 0.95 };

const criterio = (descripcion: string, ubicacion?: string) => ({ tipo: 'criterio', descripcion, ...(ubicacion ? { ubicacion } : {}) });

describe('leerCriterio', () => {
  it('lee nombre, puntos, estado, justificación y cita', () => {
    expect(leerCriterio('Análisis | 18/20 | encontrada | Identifica actores', 'actores del sistema')).toEqual({
      nombre: 'Análisis',
      puntos: 18,
      maximo: 20,
      estado: 'encontrada',
      justificacion: 'Identifica actores',
      cita: 'actores del sistema',
    });
    expect(leerCriterio('Diagramas | 0/20 | no verificable | -')?.estado).toBe('no_verificable');
    expect(leerCriterio('sin formato')).toBeNull();
  });
});

describe('refinarPropuesta', () => {
  it('suma los criterios verificados y usa esa suma como nota', () => {
    const r = refinarPropuesta({
      resultado: {
        ...base,
        puntaje_sugerido: 90,
        errores: [
          criterio('Análisis de requisitos | 20/25 | encontrada | Hay actores y casos de uso', 'se identificaron los actores del sistema y los casos de uso principales'),
          criterio('Conclusiones | 25/25 | encontrada | Conclusiones claras', 'el sistema propuesto reduce el tiempo de atención y facilita el control del inventario'),
          criterio('Diagramas | 0/25 | ausente | No incluye diagramas gráficos'),
          criterio('Justificación de tecnologías | 0/25 | ausente | No justifica las tecnologías'),
          { tipo: 'ausencia', descripcion: 'Faltan diagramas UML' },
        ],
      },
      documento: DOCUMENTO,
      actividad: '',
      nombresIntegrantes: ['Ana Pérez Rojas', 'Luis Gómez Soliz'],
    });
    expect(r.puntaje).toBe(45);
    expect(r.detalle.desglose).toBe(true);
    expect(r.detalle.criterios).toHaveLength(4);
    expect(r.errores).toEqual([{ tipo: 'ausencia', descripcion: 'Faltan diagramas UML' }]);
    expect(r.explicacion).toContain('El puntaje se calcula solo con los criterios que tienen evidencia verificable');
  });

  it('no da puntos de colaboración por los nombres de la portada', () => {
    const r = refinarPropuesta({
      resultado: {
        ...base,
        puntaje_sugerido: 100,
        errores: [
          criterio('Trabajo colaborativo | 5/5 | encontrada | Aparecen todos los integrantes', 'Integrantes: Ana Pérez Rojas, Luis Gómez Soliz'),
          criterio('Conclusiones | 95/95 | encontrada | Claras', 'el sistema propuesto reduce el tiempo de atención y facilita el control del inventario'),
        ],
      },
      documento: DOCUMENTO,
      actividad: '',
      nombresIntegrantes: ['Ana Pérez Rojas', 'Luis Gómez Soliz'],
    });
    const colab = r.detalle.criterios.find((c) => c.nombre === 'Trabajo colaborativo');
    expect(colab?.estado).toBe('no_verificable');
    expect(colab?.puntos).toBeNull();
    expect(r.puntaje).toBe(95);
    expect(r.detalle.puntos_por_verificar).toBe(5);
    expect(r.confianza).toBeLessThanOrEqual(0.7);
  });

  it('acepta evidencia de colaboración que viene del registro de actividad', () => {
    const actividad = resumirColaboracion({
      integrantes: [
        { acciones: 12, tareasAsignadas: 3, tareasCompletadas: 3, respuestas: 2, subioDocumento: true },
        { acciones: 9, tareasAsignadas: 2, tareasCompletadas: 2, respuestas: 3, subioDocumento: false },
      ],
    });
    const r = refinarPropuesta({
      resultado: {
        ...base,
        puntaje_sugerido: 5,
        errores: [criterio('Trabajo colaborativo | 5/5 | encontrada | Ambos integrantes con tareas completadas', 'Integrante 1: 12 acción(es) registrada(s); 3 tarea(s) asignada(s), 3 completada(s)')],
      },
      documento: DOCUMENTO,
      actividad,
      nombresIntegrantes: ['Ana Pérez Rojas', 'Luis Gómez Soliz'],
    });
    expect(r.detalle.criterios[0].estado).toBe('encontrada');
    expect(r.puntaje).toBe(100);
  });

  it('descarta citas que no están en el documento (evidencia inventada)', () => {
    const r = refinarPropuesta({
      resultado: {
        ...base,
        puntaje_sugerido: 100,
        errores: [criterio('Diagramas | 100/100 | encontrada | Incluye diagramas UML completos', 'Figura 3: diagrama de clases con herencia múltiple y patrones')],
      },
      documento: DOCUMENTO,
      actividad: '',
      nombresIntegrantes: [],
    });
    expect(r.detalle.criterios[0].estado).toBe('no_verificable');
    expect(r.puntaje).toBe(0);
    expect(r.detalle.advertencias.join(' ')).toContain('no aparece en el documento');
  });

  it('lleva a escala 100 cuando los máximos no suman 100', () => {
    const r = refinarPropuesta({
      resultado: {
        ...base,
        puntaje_sugerido: 80,
        errores: [
          criterio('Conclusiones | 4/5 | encontrada | Claras', 'el sistema propuesto reduce el tiempo de atención y facilita el control del inventario'),
          criterio('Diagramas | 0/5 | ausente | Sin diagramas'),
        ],
      },
      documento: DOCUMENTO,
      actividad: '',
      nombresIntegrantes: [],
    });
    expect(r.puntaje).toBe(40);
    expect(r.detalle.advertencias.join(' ')).toContain('escala 100');
  });

  it('sin desglose no propone una nota basada en el puntaje bruto del modelo', () => {
    const r = refinarPropuesta({
      resultado: { ...base, puntaje_sugerido: 70, errores: [{ tipo: 'contenido', descripcion: 'Falta profundidad' }] },
      documento: DOCUMENTO,
      actividad: '',
      nombresIntegrantes: [],
    });
    expect(r.puntaje).toBe(0);
    expect(r.detalle.desglose).toBe(false);
    expect(r.confianza).toBe(0.5);
    expect(r.detalle.advertencias[0]).toContain('no desglosó');
    expect(r.explicacion).toContain('puntaje automático es 0');
  });

  it('usa la misma suma normalizada en total, criterios y análisis, sin conservar puntajes narrativos del modelo', () => {
    const r = refinarPropuesta({
      resultado: {
        ...base,
        valoracion: 'La propuesta merece 100/100.',
        explicacion: 'El modelo asignó 90/100.',
        puntaje_sugerido: 90,
        errores: [
          criterio('Análisis | 3/5 | encontrada | Explica el problema', 'se identificaron los actores del sistema'),
          criterio('Fuentes | 4/5 | no_verificable | La IA asignó 4/5', ''),
        ],
      },
      documento: DOCUMENTO,
      actividad: '',
      nombresIntegrantes: [],
    });

    expect(r.puntaje).toBe(30);
    expect(r.detalle.criterios.map((c) => c.puntos)).toEqual([3, null]);
    expect(r.detalle.criterios.reduce((suma, c) => suma + (c.puntos ?? 0), 0)).toBe(3);
    expect(r.explicacion).toContain('Análisis — 3/5');
    expect(r.explicacion).toContain('Fuentes — sin puntaje (máx. 5)');
    expect(r.explicacion).not.toContain('90/100');
    expect(r.explicacion).not.toContain('100/100');
    expect(r.explicacion).not.toContain('4/5');
    expect(r.valoracion).not.toContain('100/100');
  });
});

describe('citaSoloNombres', () => {
  it('detecta citas formadas por nombres de integrantes', () => {
    expect(citaSoloNombres('Ana Pérez Rojas y Luis Gómez Soliz', ['Ana Pérez Rojas', 'Luis Gómez Soliz'])).toBe(true);
    expect(citaSoloNombres('Ana dividió las secciones: análisis, diseño y pruebas entre los integrantes', ['Ana Pérez Rojas'])).toBe(false);
  });
});
