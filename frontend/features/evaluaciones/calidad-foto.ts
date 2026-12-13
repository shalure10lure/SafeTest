// ─────────────────────────────────────────────────────────────────────────────
// Calidad de la foto del procedimiento
// La foto es el RESPALDO del trabajo del estudiante: tiene que poder leerse.
// Antes de enviarla se mide en el propio celular (sin subir nada) si está
// borrosa, muy oscura o con demasiado brillo/reflejo, y se le pide repetirla.
//
// Es una medición aproximada. Por eso los umbrales son constantes ajustables:
// conviene calibrarlos con fotos reales hechas con los celulares de tus
// compañeros (hoja con lápiz y con lapicero, con luz de día y de noche).
// ─────────────────────────────────────────────────────────────────────────────

/** Problemas que se pueden detectar en una foto. */
export type ProblemaFoto = 'borrosa' | 'oscura' | 'sobreexpuesta' | 'poco_contraste';

/** Píxeles RGBA de la imagen (compatible con `ImageData` del navegador). */
export interface PixelesRGBA {
    data: ArrayLike<number>; // [R,G,B,A, R,G,B,A, ...]
    width: number;
    height: number;
}

/** Resultado de analizar una foto. */
export interface ResultadoCalidadFoto {
    ok: boolean; // true si no se detectó ningún problema
    problemas: ProblemaFoto[]; // lista de problemas detectados
    nitidez: number; // varianza del laplaciano (más alto = más nítida)
    brillo: number; // brillo medio de 0 (negro) a 255 (blanco)
    contraste: number; // desviación estándar del brillo (más alto = más contraste)
}

/** Umbrales de decisión (ajustables tras probar con fotos reales). */
export const UMBRALES_FOTO = {
    /**
     * Por debajo de esta nitidez (varianza del laplaciano DESPUÉS de suavizar)
     * la foto se considera borrosa. Calibrado con fotos reales de cámara web:
     * las nítidas dan ~180 y las borrosas o lejanas ~35-50.
     */
    nitidezMinima: 60,
    /** Brillo medio mínimo: por debajo, la foto está demasiado oscura. */
    brilloMinimo: 80,
    /** Brillo medio máximo: por encima, hay exceso de luz o reflejo. */
    brilloMaximo: 245,
    /** Contraste mínimo: hoja muy lejos, oscura o letra casi invisible. */
    contrasteMinimo: 35,
};

/**
 * Analiza la foto: calcula el brillo medio y la nitidez (varianza del
 * laplaciano sobre la imagen en grises, un método estándar para detectar
 * desenfoque: una foto nítida tiene bordes marcados, una borrosa no).
 * Se recomienda pasar la imagen reducida (~640 px) para que sea rápido y la
 * medida no dependa de la resolución de la cámara.
 */
export function analizarCalidadFoto(
    imagen: PixelesRGBA,
    umbrales = UMBRALES_FOTO,
): ResultadoCalidadFoto {
    const { data, width, height } = imagen;
    const total = width * height;

    // Imagen demasiado pequeña o incompleta: no se puede medir, no se bloquea nada.
    if (width < 5 || height < 5 || data.length < total * 4) {
        return { ok: true, problemas: [], nitidez: 0, brillo: 0, contraste: 0 };
    }

    // 1) Pasar a escala de grises; se calcula el brillo medio y el contraste.
    const gris = new Float32Array(total);
    let suma = 0;
    let sumaCuadrados = 0;
    for (let i = 0; i < total; i += 1) {
        const o = i * 4;
        const valor = 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
        gris[i] = valor;
        suma += valor;
        sumaCuadrados += valor * valor;
    }
    const brillo = suma / total;
    const contraste = Math.sqrt(Math.max(0, sumaCuadrados / total - brillo * brillo));

    // 2) Suavizado 3x3: el ruido de la cámara (grano) produce bordes falsos que
    //    harían parecer nítida una foto borrosa. Después de suavizar, solo los
    //    bordes reales (trazos de la letra) siguen aportando.
    const suave = new Float32Array(total);
    for (let y = 1; y < height - 1; y += 1) {
        for (let x = 1; x < width - 1; x += 1) {
            const i = y * width + x;
            suave[i] =
                (gris[i - width - 1] + gris[i - width] + gris[i - width + 1] +
                    gris[i - 1] + gris[i] + gris[i + 1] +
                    gris[i + width - 1] + gris[i + width] + gris[i + width + 1]) / 9;
        }
    }

    // 3) Laplaciano (4 vecinos) sobre la imagen suavizada: su varianza es la nitidez.
    let sumaLap = 0;
    let sumaLap2 = 0;
    let cuenta = 0;
    for (let y = 2; y < height - 2; y += 1) {
        for (let x = 2; x < width - 2; x += 1) {
            const i = y * width + x;
            const lap = suave[i - width] + suave[i + width] + suave[i - 1] + suave[i + 1] - 4 * suave[i];
            sumaLap += lap;
            sumaLap2 += lap * lap;
            cuenta += 1;
        }
    }
    const media = sumaLap / cuenta;
    const nitidez = sumaLap2 / cuenta - media * media;

    // 4) Decidir qué problemas tiene.
    const problemas: ProblemaFoto[] = [];
    if (nitidez < umbrales.nitidezMinima) problemas.push('borrosa');
    if (brillo < umbrales.brilloMinimo) problemas.push('oscura');
    if (brillo > umbrales.brilloMaximo) problemas.push('sobreexpuesta');
    // Si ya se dijo que está oscura o con reflejo, el contraste bajo es consecuencia.
    if (contraste < umbrales.contrasteMinimo && !problemas.includes('oscura') && !problemas.includes('sobreexpuesta')) {
        problemas.push('poco_contraste');
    }

    return { ok: problemas.length === 0, problemas, nitidez, brillo, contraste };
}

/** Texto para el estudiante: qué pasó y cómo arreglarlo. */
export function mensajeCalidadFoto(problemas: ProblemaFoto[]): string {
    const consejos: Record<ProblemaFoto, string> = {
        borrosa: 'se ve borrosa: apoya el celular, deja que enfoque y vuelve a tomarla',
        oscura: 'está muy oscura: busca más luz y vuelve a tomarla',
        sobreexpuesta: 'tiene demasiado brillo o reflejo: evita que la luz rebote sobre la hoja',
        poco_contraste: 'se lee con dificultad: acerca la hoja hasta que tu letra ocupe la pantalla y busca más luz',
    };
    const detalle = problemas.map((problema) => consejos[problema]).join('; ');
    return `Tu foto ${detalle}. Tu docente necesita poder leer tu letra y tu procedimiento.`;
}
